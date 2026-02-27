#include <OneWire.h>
#include <DallasTemperature.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>
#include <Wire.h>

// ── Pin config ────────────────────────────────────────────────────────────────
#define ONE_WIRE_BUS 5   // DS18B20 data pin
// MPU-6050: SDA = GPIO 21, SCL = GPIO 22 (Wire defaults on ESP32)

// ── Step detection ────────────────────────────────────────────────────────────
#define STEP_THRESHOLD   12.5   // m/s² — acceleration magnitude to count a step
#define STEP_COOLDOWN_MS 250    // minimum ms between steps (debounce)
#define STRIDE_LENGTH_M  0.75   // metres per step (default, ~adult stride)
#define SPEED_DECAY_MS   2000   // zero out speed after this many ms with no step

// ── Globals ───────────────────────────────────────────────────────────────────
OneWire           oneWire(ONE_WIRE_BUS);
DallasTemperature tempSensor(&oneWire);
Adafruit_MPU6050  mpu;

long    stepCount      = 0;
float   totalDist      = 0.0;   // metres
float   currentSpeed   = 0.0;   // m/s
bool    stepHigh       = false;  // hysteresis flag
unsigned long lastStepMs  = 0;
unsigned long lastSendMs  = 0;

// ── Setup ─────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);  // SDA, SCL

  // DS18B20 — enable internal pull-up on data pin (replaces external 4.7kΩ resistor)
  pinMode(ONE_WIRE_BUS, INPUT_PULLUP);
  tempSensor.begin();

  // MPU-6050
  if (!mpu.begin()) {
    Serial.println("MPU-6050 not found — check wiring!");
    while (true) delay(100);
  }
  mpu.setAccelerometerRange(MPU6050_RANGE_4_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

  Serial.println("Ready!");
}

// ── Loop ──────────────────────────────────────────────────────────────────────
void loop() {
  unsigned long now = millis();

  // ── Read IMU ─────────────────────────────────────────────────────────────
  sensors_event_t accel, gyro, temp_event;
  mpu.getEvent(&accel, &gyro, &temp_event);

  float ax = accel.acceleration.x;
  float ay = accel.acceleration.y;
  float az = accel.acceleration.z;
  float magnitude = sqrt(ax * ax + ay * ay + az * az);

  // Step detection with hysteresis
  if (!stepHigh && magnitude > STEP_THRESHOLD) {
    stepHigh = true;
    if (now - lastStepMs > STEP_COOLDOWN_MS) {
      unsigned long interval = now - lastStepMs;
      stepCount++;
      totalDist   = stepCount * STRIDE_LENGTH_M;
      currentSpeed = STRIDE_LENGTH_M / (interval / 1000.0);
      lastStepMs  = now;
    }
  } else if (stepHigh && magnitude < STEP_THRESHOLD * 0.75) {
    stepHigh = false;  // hysteresis: reset only when magnitude drops below 75% of threshold
  }

  // Decay speed to 0 after inactivity
  if (now - lastStepMs > SPEED_DECAY_MS) {
    currentSpeed = 0.0;
  }

  // ── Send every 500 ms ─────────────────────────────────────────────────────
  if (now - lastSendMs >= 500) {
    lastSendMs = now;

    // Read DS18B20
    tempSensor.requestTemperatures();
    float tempC = tempSensor.getTempCByIndex(0);

    // Build JSON
    String json = "{";
    json += "\"temp\":"  + String(tempC, 1)             + ",";
    json += "\"steps\":" + String(stepCount)             + ",";
    json += "\"dist\":"  + String(totalDist, 1)          + ",";
    json += "\"speed\":" + String(currentSpeed, 2)       + ",";
    json += "\"gx\":"    + String(gyro.gyro.x, 2)        + ",";
    json += "\"gy\":"    + String(gyro.gyro.y, 2)        + ",";
    json += "\"gz\":"    + String(gyro.gyro.z, 2);
    json += "}\n";

    Serial.print(json);
  }
}
