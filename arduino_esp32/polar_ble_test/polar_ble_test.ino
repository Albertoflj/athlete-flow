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

// NimBLE role stripping is in platformio.ini build_flags (or defined here for Arduino IDE).
#ifndef CONFIG_BT_NIMBLE_ROLE_PERIPHERAL_DISABLED
  #define CONFIG_BT_NIMBLE_ROLE_PERIPHERAL_DISABLED
  #define CONFIG_BT_NIMBLE_ROLE_BROADCASTER_DISABLED
#endif

#include <NimBLEDevice.h>
#include <WiFi.h>
#include <WiFiClient.h>
#include <ESPmDNS.h>
#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_MLX90614.h>

// ── Config ────────────────────────────────────────────────────────────────────
// Fill in before flashing. Do NOT commit real values — keep them in a
// local-only copy of this file. See README for setup.
// Tried in order — first match wins
static const char* WIFI_SSIDS[] = {
  "alberto",
  "Alberto\xe2\x80\x99s Iphone",   // smart quote '
  "Alberto's Iphone",               // normal quote '
  "Alberto iPhone",
};
static const int WIFI_SSID_COUNT = sizeof(WIFI_SSIDS) / sizeof(WIFI_SSIDS[0]);
#define WIFI_PASSWORD  "alberto1"

// mDNS hostname — resolved automatically after WiFi connects.
// Falls back to INGEST_HOST_FALLBACK if resolution fails.
#define INGEST_MDNS_HOST   "Albertos-MacBook-Pro"  // → Albertos-MacBook-Pro.local
#define INGEST_HOST_FALLBACK "172.20.10.2"
#define INGEST_PORT    3000
#define INGEST_PATH    "/api/esp32/ingest"
// Must match ESP32_INGEST_SECRET in the app's .env
#define INGEST_SECRET  "518a458a71989b635efd59e7fb2fa2e6ee13fde57c336c184d2a7358aefcb091"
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

// Sprint detection (cadence-based — independent of stride assumption)
#define SPRINT_CADENCE_SPM       180.0f  // steps/min — running threshold
#define SPRINT_MIN_DURATION_MS   2000    // sustained ≥2s = +1 sprint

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

// Cadence (EMA, steps/min)
static float          cadence      = 0.0f;

// Sprint tracking (count of sustained high-cadence efforts)
static int            sprintCount   = 0;
static bool           inSprint      = false;
static unsigned long  sprintEnterMs = 0;

// ── Host discovery ────────────────────────────────────────────────────────────
static IPAddress ingestIP;
static bool      ingestResolved = false;

static bool tryMdns() {
  MDNS.begin("esp32-wristband");
  IPAddress resolved = MDNS.queryHost(INGEST_MDNS_HOST);
  if (resolved != IPAddress()) {
    ingestIP = resolved;
    return true;
  }
  return false;
}

static bool scanSubnet() {
  Serial.println("Scan: searching subnet for port 3000...");
  IPAddress myIP   = WiFi.localIP();
  IPAddress gw     = WiFi.gatewayIP();
  IPAddress subnet = WiFi.subnetMask();

  uint32_t net  = (uint32_t)myIP & (uint32_t)subnet;
  uint32_t bcast = net | ~(uint32_t)subnet;

  for (uint32_t ip = net + 1; ip < bcast; ip++) {
    IPAddress candidate(ip);
    if (candidate == myIP || candidate == gw) continue;

    WiFiClient probe;
    probe.setTimeout(1);
    if (probe.connect(candidate, INGEST_PORT)) {
      probe.stop();
      ingestIP = candidate;
      Serial.print("Scan: found server → ");
      Serial.println(ingestIP);
      return true;
    }
  }
  Serial.println("Scan: no server found on subnet.");
  return false;
}

static void resolveIngestHost() {
  for (int attempt = 1; attempt <= 3; attempt++) {
    Serial.print("mDNS attempt ");
    Serial.print(attempt);
    Serial.print("/3: ");
    Serial.print(INGEST_MDNS_HOST);
    Serial.println(".local");

    if (tryMdns()) {
      ingestResolved = true;
      Serial.print("mDNS: resolved → ");
      Serial.println(ingestIP);
      return;
    }
    delay(1000);
  }

  Serial.println("mDNS: 3 attempts failed, scanning subnet...");
  if (scanSubnet()) {
    ingestResolved = true;
    return;
  }

  ingestIP.fromString(INGEST_HOST_FALLBACK);
  ingestResolved = true;
  Serial.print("Fallback → ");
  Serial.println(ingestIP);
}

static const char* matchedSSID = nullptr;

static const char* findKnownSSID() {
  Serial.println("WiFi: scanning networks...");
  int n = WiFi.scanNetworks();
  for (int i = 0; i < n; i++) {
    Serial.print("  ["); Serial.print(i); Serial.print("] \"");
    Serial.print(WiFi.SSID(i)); Serial.print("\"  RSSI=");
    Serial.println(WiFi.RSSI(i));
  }
  for (int s = 0; s < WIFI_SSID_COUNT; s++) {
    for (int i = 0; i < n; i++) {
      if (WiFi.SSID(i) == WIFI_SSIDS[s]) {
        WiFi.scanDelete();
        return WIFI_SSIDS[s];
      }
    }
  }
  WiFi.scanDelete();
  return nullptr;
}

static void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;

  WiFi.disconnect(true);
  delay(100);
  WiFi.mode(WIFI_STA);

  if (!matchedSSID) {
    matchedSSID = findKnownSSID();
    if (!matchedSSID) {
      Serial.println("WiFi: no known SSID found — will retry next loop.");
      return;
    }
  }

  Serial.print("WiFi: connecting to \"");
  Serial.print(matchedSSID);
  Serial.println("\"");
  WiFi.begin(matchedSSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(250);
    Serial.print('.');
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi connected. IP=");
    Serial.println(WiFi.localIP());
    resolveIngestHost();
  } else {
    Serial.print("WiFi failed — status: ");
    switch (WiFi.status()) {
      case WL_NO_SSID_AVAIL:  Serial.println("SSID not found"); break;
      case WL_CONNECT_FAILED: Serial.println("wrong password or auth fail"); break;
      case WL_DISCONNECTED:   Serial.println("disconnected / timeout"); break;
      default:                Serial.println(WiFi.status()); break;
    }
    matchedSSID = nullptr;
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
  Wire.setPins(I2C_SDA, I2C_SCL);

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

      // Cadence (steps/min). EMA so a single short interval doesn't spike it.
      float instantCad = 60000.0f / (float)interval;
      cadence = (cadence == 0.0f) ? instantCad : (cadence * 0.7f + instantCad * 0.3f);

      lastStepMs = now;
    }
  } else if (stepHigh && mag < STEP_THRESHOLD * 0.75f) {
    stepHigh = false;
  }

  if (now - lastStepMs > SPEED_DECAY_MS) {
    currentSpeed = 0.0f;
    cadence      = 0.0f;  // no steps for a while → cadence drops to 0
  }

  // Sprint = cadence ≥ threshold sustained for ≥2 s. Counted once per effort.
  if (cadence >= SPRINT_CADENCE_SPM) {
    if (sprintEnterMs == 0) sprintEnterMs = now;
    if (!inSprint && now - sprintEnterMs >= SPRINT_MIN_DURATION_MS) {
      inSprint = true;
      sprintCount++;
    }
  } else {
    sprintEnterMs = 0;
    inSprint      = false;
  }
}

// ── POST to app ───────────────────────────────────────────────────────────────
static void postReading() {
  if (WiFi.status() != WL_CONNECTED) return;

  // Nothing worth sending if no sensor produced anything yet
  if (!hasHr && !mpuOk && !mlxOk) return;

  if (!ingestResolved) return;

  WiFiClient client;
  client.setTimeout(2);
  if (!client.connect(ingestIP, INGEST_PORT)) {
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
                  ",\"steps\":%ld,\"dist\":%.1f,\"speed\":%.2f,\"cad\":%.0f,\"sprints\":%d",
                  stepCount, totalDist, currentSpeed, cadence, sprintCount);
  }
  n += snprintf(body + n, sizeof(body) - n, "}");

  client.print("POST " INGEST_PATH " HTTP/1.0\r\n");
  client.print("Host: "); client.print(ingestIP); client.print("\r\n");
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

  WiFi.disconnect(true);
  delay(100);

  initSensors();
  ensureWifi();

  NimBLEDevice::init("athlete-flow-esp32");

  NimBLEScan* scan = NimBLEDevice::getScan();
  scan->setScanCallbacks(new ScanCallbacks(), false);
  scan->setActiveScan(true);
  scan->setInterval(200);
  scan->setWindow(50);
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
