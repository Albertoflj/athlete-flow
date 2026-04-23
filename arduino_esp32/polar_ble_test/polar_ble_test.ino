// polar_ble_test.ino
// ESP32-C3 wristband firmware.
//   BLE central  → Polar OH1 heart rate (standard HRM profile)
//   I2C sensors  → MPU-6050 (steps/dist/speed)  +  MLX90614 (IR body temp)
//   WiFi         → POSTs a combined JSON every 500 ms to the athlete-flow app
//
// Sensors are optional — if one fails to initialize at boot, its fields are
// simply omitted from the JSON and the app renders them as null.
//
// Requires (Arduino Library Manager):
//   - NimBLE-Arduino (v2.x)
//   - Adafruit MPU6050
//   - Adafruit MLX90614
//   - Adafruit Unified Sensor

// Strip unused NimBLE roles to shrink the binary (central-only).
// Must appear BEFORE NimBLEDevice.h is included.
#define CONFIG_BT_NIMBLE_ROLE_PERIPHERAL_DISABLED
#define CONFIG_BT_NIMBLE_ROLE_BROADCASTER_DISABLED

#include <NimBLEDevice.h>
#include <WiFi.h>
#include <WiFiClient.h>
#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_MLX90614.h>

// ── Config ────────────────────────────────────────────────────────────────────
// Fill in before flashing. Do NOT commit real values — keep them in a
// local-only copy of this file. See README for setup.
#define WIFI_SSID      "YOUR_WIFI_SSID"
#define WIFI_PASSWORD  "YOUR_WIFI_PASSWORD"

#define INGEST_HOST    "YOUR_APP_HOST_IP"   // e.g. "192.168.1.42" — where the Next.js dev server runs
#define INGEST_PORT    3000
#define INGEST_PATH    "/api/esp32/ingest"
// Must match ESP32_INGEST_SECRET in the app's .env
#define INGEST_SECRET  "YOUR_INGEST_SECRET"
#define ATHLETE_ID     1   // Alexandru Popescu

#define POST_PERIOD_MS 500

// I2C pins for ESP32-C3 PRO MINI
#define I2C_SDA        8
#define I2C_SCL        9

// Step detection
#define STEP_THRESHOLD   12.5f  // m/s² — magnitude to count a step
#define STEP_COOLDOWN_MS 250
#define STRIDE_LENGTH_M  0.75f
#define SPEED_DECAY_MS   2000

// BLE HRM profile
static const NimBLEUUID HR_SERVICE_UUID((uint16_t)0x180D);
static const NimBLEUUID HR_MEAS_UUID((uint16_t)0x2A37);
static const char* POLAR_NAME_PREFIX = "Polar";

// ── State ─────────────────────────────────────────────────────────────────────
static NimBLEAdvertisedDevice* foundDevice = nullptr;
static NimBLEClient*           pClient     = nullptr;
static bool                    bleConnected = false;

static volatile uint16_t       latestHr    = 0;
static volatile bool           hasHr       = false;
static unsigned long           lastPostMs  = 0;

// Sensor presence (detected once at boot)
static Adafruit_MPU6050  mpu;
static Adafruit_MLX90614 mlx;
static bool mpuOk = false;
static bool mlxOk = false;

// Step tracking
static long           stepCount    = 0;
static float          totalDist    = 0.0f;
static float          currentSpeed = 0.0f;
static bool           stepHigh     = false;
static unsigned long  lastStepMs   = 0;

// ── WiFi ──────────────────────────────────────────────────────────────────────
static void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.print("WiFi connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(250);
    Serial.print('.');
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi connected. IP=");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi failed — will retry.");
  }
}

// ── BLE scan callback ─────────────────────────────────────────────────────────
class ScanCallbacks : public NimBLEScanCallbacks {
  void onResult(const NimBLEAdvertisedDevice* dev) override {
    std::string name = dev->getName();
    if (name.empty()) return;
    Serial.print("Found: ");
    Serial.print(name.c_str());
    Serial.print("  RSSI=");
    Serial.println(dev->getRSSI());

    if (name.rfind(POLAR_NAME_PREFIX, 0) == 0) {
      Serial.println("→ Polar device matched. Stopping scan.");
      foundDevice = const_cast<NimBLEAdvertisedDevice*>(dev);
      NimBLEDevice::getScan()->stop();
    }
  }
};

class ClientCallbacks : public NimBLEClientCallbacks {
  void onConnect(NimBLEClient* c) override {
    Serial.println("BLE connected.");
  }
  void onDisconnect(NimBLEClient* c, int reason) override {
    Serial.print("BLE disconnected. reason=");
    Serial.println(reason);
    bleConnected = false;
    hasHr = false;
  }
};

static void hrNotifyCB(NimBLERemoteCharacteristic* chr,
                       uint8_t* data, size_t length, bool isNotify) {
  if (length < 2) return;
  uint8_t flags = data[0];
  uint16_t hr;
  if (flags & 0x01) {
    if (length < 3) return;
    hr = (uint16_t)data[1] | ((uint16_t)data[2] << 8);
  } else {
    hr = data[1];
  }
  latestHr = hr;
  hasHr = true;
}

// ── Connect & subscribe ───────────────────────────────────────────────────────
static bool connectToPolar() {
  if (!foundDevice) return false;

  Serial.print("Connecting to ");
  Serial.println(foundDevice->getAddress().toString().c_str());

  pClient = NimBLEDevice::createClient();
  pClient->setClientCallbacks(new ClientCallbacks(), true);

  if (!pClient->connect(foundDevice)) {
    Serial.println("connect() failed.");
    NimBLEDevice::deleteClient(pClient);
    pClient = nullptr;
    return false;
  }

  NimBLERemoteService* svc = pClient->getService(HR_SERVICE_UUID);
  if (!svc) { Serial.println("HR service not found."); pClient->disconnect(); return false; }

  NimBLERemoteCharacteristic* chr = svc->getCharacteristic(HR_MEAS_UUID);
  if (!chr) { Serial.println("HR characteristic not found."); pClient->disconnect(); return false; }

  if (!chr->canNotify() || !chr->subscribe(true, hrNotifyCB)) {
    Serial.println("subscribe() failed.");
    pClient->disconnect();
    return false;
  }

  Serial.println("Subscribed to HR notifications.");
  bleConnected = true;
  return true;
}

// ── Sensors ───────────────────────────────────────────────────────────────────
static void initSensors() {
  Wire.begin(I2C_SDA, I2C_SCL);

  if (mpu.begin()) {
    mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
    mpu.setGyroRange(MPU6050_RANGE_500_DEG);
    mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
    mpuOk = true;
    Serial.println("MPU-6050: OK");
  } else {
    Serial.println("MPU-6050: not detected — motion fields omitted");
  }

  if (mlx.begin()) {
    mlxOk = true;
    Serial.println("MLX90614: OK");
  } else {
    Serial.println("MLX90614: not detected — temp field omitted");
  }
}

static void updateMotion() {
  if (!mpuOk) return;

  sensors_event_t a, g, t;
  mpu.getEvent(&a, &g, &t);

  float mag = sqrtf(a.acceleration.x * a.acceleration.x +
                    a.acceleration.y * a.acceleration.y +
                    a.acceleration.z * a.acceleration.z);

  unsigned long now = millis();
  if (!stepHigh && mag > STEP_THRESHOLD) {
    stepHigh = true;
    if (now - lastStepMs > STEP_COOLDOWN_MS) {
      unsigned long interval = now - lastStepMs;
      stepCount++;
      totalDist    = stepCount * STRIDE_LENGTH_M;
      currentSpeed = STRIDE_LENGTH_M / (interval / 1000.0f);
      lastStepMs   = now;
    }
  } else if (stepHigh && mag < STEP_THRESHOLD * 0.75f) {
    stepHigh = false;
  }

  if (now - lastStepMs > SPEED_DECAY_MS) currentSpeed = 0.0f;
}

// ── POST to app ───────────────────────────────────────────────────────────────
static void postReading() {
  if (WiFi.status() != WL_CONNECTED) return;

  // Nothing worth sending if no sensor produced anything yet
  if (!hasHr && !mpuOk && !mlxOk) return;

  WiFiClient client;
  client.setTimeout(2);
  if (!client.connect(INGEST_HOST, INGEST_PORT)) {
    Serial.println("POST connect failed");
    return;
  }

  // Build JSON. Only include fields for sensors that are present.
  char body[192];
  int n = 0;
  n += snprintf(body + n, sizeof(body) - n, "{\"athleteId\":%d", ATHLETE_ID);
  if (hasHr) {
    n += snprintf(body + n, sizeof(body) - n, ",\"hr\":%u", (unsigned)latestHr);
  }
  if (mlxOk) {
    float t = mlx.readObjectTempC();
    n += snprintf(body + n, sizeof(body) - n, ",\"temp\":%.1f", t);
  }
  if (mpuOk) {
    n += snprintf(body + n, sizeof(body) - n,
                  ",\"steps\":%ld,\"dist\":%.1f,\"speed\":%.2f",
                  stepCount, totalDist, currentSpeed);
  }
  n += snprintf(body + n, sizeof(body) - n, "}");

  client.print("POST " INGEST_PATH " HTTP/1.0\r\n");
  client.print("Host: " INGEST_HOST "\r\n");
  client.print("Authorization: Bearer " INGEST_SECRET "\r\n");
  client.print("Content-Type: application/json\r\n");
  client.print("Content-Length: "); client.print(n); client.print("\r\n");
  client.print("Connection: close\r\n\r\n");
  client.write((const uint8_t*)body, n);

  unsigned long deadline = millis() + 1500;
  while (client.connected() && !client.available() && millis() < deadline) delay(1);
  if (client.available()) {
    String line = client.readStringUntil('\n');
    if (line.indexOf(" 200") < 0) {
      Serial.print("POST: "); Serial.println(line);
    }
  } else {
    Serial.println("POST no response");
  }
  client.stop();

  // Mirror the payload on serial for debugging
  Serial.println(body);
}

// ── setup / loop ──────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("wristband firmware — booting");

  initSensors();
  ensureWifi();

  NimBLEDevice::init("athlete-flow-esp32");

  NimBLEScan* scan = NimBLEDevice::getScan();
  scan->setScanCallbacks(new ScanCallbacks(), false);
  scan->setActiveScan(true);
  scan->setInterval(100);
  scan->setWindow(99);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) ensureWifi();

  // BLE is optional — still post temp/motion if Polar is missing
  if (!bleConnected) {
    if (!foundDevice) {
      NimBLEDevice::getScan()->getResults(3 * 1000, false);  // 3 s per attempt
    }
    if (foundDevice) {
      if (!connectToPolar()) {
        foundDevice = nullptr;
      }
    }
  }

  updateMotion();

  unsigned long now = millis();
  if (now - lastPostMs >= POST_PERIOD_MS) {
    lastPostMs = now;
    postReading();
  }

  delay(10);
}
