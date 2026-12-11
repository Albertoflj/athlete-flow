# Wristband hardware setup

This guide is **optional**. You only need to follow it if you want to stream
live heart-rate, body-temperature, and motion data from a physical wristband
into the app. The web app works fully without the hardware — see
[DEVELOPMENT.md](DEVELOPMENT.md) first.

## What the wristband does

```
┌──────────────┐   BLE    ┌─────────────────────┐   WiFi HTTP   ┌───────────────┐
│ Polar OH1    │ ───────▶ │  ESP32-C3 PRO MINI  │ ────────────▶ │ Next.js ingest│
│ (heart rate) │          │  + MLX90614 (temp)  │  /api/esp32/  │    endpoint   │
└──────────────┘          │  + MPU-6050 (IMU)   │    ingest     └───────┬───────┘
                          └─────────────────────┘                       │ SSE
                                                                        ▼
                                                                ┌───────────────┐
                                                                │ LiveTraining  │
                                                                │     Panel     │
                                                                └───────────────┘
```

The ESP32-C3 is BLE central (talking to the Polar OH1) **and** a WiFi station
(posting combined JSON to the app every 500 ms). Sensors are optional: if the
MLX or MPU fails to initialise at boot, their fields are omitted from the
payload and the app renders them as "—".

## Bill of materials

| Part | Purpose | Notes |
|---|---|---|
| ESP32-C3 PRO MINI | Microcontroller (BLE + WiFi + I2C) | Module ESP32-C3FH4, USB-C native |
| Polar OH1 | Heart rate monitor (BLE GATT HR profile) | Any standard BLE HRM works |
| MLX90614ESF (GY-906) | IR non-contact body temperature | I2C, addr `0x5A` |
| MPU-6050 (GY-521) | Accelerometer + gyroscope | I2C, addr `0x68`, AD0 → GND |
| USB-C cable + host | Flashing + serial debug | |

## Wiring

Both I2C sensors share the same bus on the ESP32-C3:

| ESP32-C3 pin | MLX90614 | MPU-6050 |
|---|---|---|
| GPIO 8 (SDA) | SDA | SDA |
| GPIO 9 (SCL) | SCL | SCL |
| 3V3 | VIN | VCC |
| GND | GND | GND + AD0 |

MPU-6050's `AD0` → GND selects address `0x68` so it doesn't clash with the
MLX at `0x5A`.

No additional pull-ups are needed — both breakout boards include them.

## Toolchain

The firmware can be built with either the **Arduino IDE** or **PlatformIO**.
Both compile the same source file,
`arduino_esp32/polar_ble_test/polar_ble_test.ino`.

### Option A — PlatformIO

The project config is
[`arduino_esp32/polar_ble_test/platformio.ini`](../arduino_esp32/polar_ble_test/platformio.ini).
It pins the board (`esp32-c3-devkitc-02`), the libraries, and the USB CDC
flags, so no manual setup is needed. `src/main.cpp` is a symlink to the
`.ino` file.

```bash
cd arduino_esp32/polar_ble_test
pio run -t upload        # build + flash
pio device monitor       # serial output at 115200 baud
```

### Option B — Arduino IDE

1. Install the **ESP32 board package** (by Espressif Systems) via Boards
   Manager.
2. Under *Tools → Board → esp32*, pick **ESP32C3 Dev Module**.
3. Set:
   - **USB CDC On Boot**: `Enabled` (so `Serial.print()` reaches the USB-C port)
   - **CPU Frequency**: `160 MHz`
   - **Flash Size**: `4MB (32Mb)`
   - **Partition Scheme**: `Default (1.2MB APP)` is fine; switch to `Minimal
     SPIFFS (1.9MB APP with OTA)` if you add code and hit the size limit.
4. Install these libraries via Library Manager:
   - `NimBLE-Arduino` (v2.x)
   - `Adafruit MPU6050`
   - `Adafruit MLX90614`
   - `Adafruit Unified Sensor`

## Flashing the firmware

The firmware lives at
[`arduino_esp32/polar_ble_test/polar_ble_test.ino`](../arduino_esp32/polar_ble_test/polar_ble_test.ino).

Before flashing, open it and edit the config block near the top:

```c
static const char* WIFI_SSIDS[] = {       // tried in order, first match wins
  "YOUR_WIFI_SSID",
};
#define WIFI_PASSWORD        "YOUR_WIFI_PASSWORD"
#define INGEST_MDNS_HOST     "Your-Laptop-Name"  // resolved as Your-Laptop-Name.local
#define INGEST_HOST_FALLBACK "192.168.1.42"      // used if discovery fails
#define INGEST_PORT          3000
#define INGEST_SECRET        "YOUR_INGEST_SECRET" // must match .env
#define ATHLETE_ID           1                    // athlete the readings belong to
```

**Do not commit real values.** They are personal credentials and a shared
secret. Keep your edits local (the `.ino` file is tracked, so either revert
before committing or use `git update-index --skip-worktree` on your local
copy).

### How the wristband finds the app

After joining WiFi, the firmware looks for your laptop in this order:

1. **mDNS** — resolves `INGEST_MDNS_HOST.local` (3 attempts). On macOS the
   name is shown in *System Settings → General → Sharing → Local hostname*.
2. **Subnet scan** — probes the local subnet for a server on port 3000.
3. **Fallback IP** — `INGEST_HOST_FALLBACK`.

To find your laptop's LAN IP for the fallback:

```bash
# macOS
ipconfig getifaddr en0
# Linux
ip -4 addr show | grep inet
```

Both the ESP32 and your laptop must be on the **same WiFi network**.

### Picking the ingest secret

The app's `.env` contains `ESP32_INGEST_SECRET`. The firmware's
`INGEST_SECRET` must be the same value. Generate one once with:

```bash
openssl rand -hex 32
```

Paste it into both `.env` and `polar_ble_test.ino` before flashing. If you
change it later, re-flash.

### Flash (Arduino IDE)

With PlatformIO, `pio run -t upload` does all of this (see *Toolchain*).

1. Plug the ESP32-C3 into USB-C.
2. *Tools → Port* → pick `/dev/cu.usbmodem*` (macOS) or `/dev/ttyACM*` (Linux).
3. Click **Upload**.
4. Open *Serial Monitor* at 115200 baud.

## Before first connect

- **Power on the Polar OH1** (tap it or strap it on so the LED breathes).
- **Disconnect the OH1 from Polar Flow / Polar Beat** and any other phone
  app. It only allows **one** BLE connection at a time — a lingering phone
  pairing will block the ESP32.
- **Start the Next.js app** on your laptop so the ingest endpoint is live:
  `docker compose up -d`.

## Expected serial output

```
wristband firmware — booting
MPU-6050: OK
MLX90614: OK
WiFi connecting to YourSSID
..
WiFi connected. IP=192.168.1.57
Found: Polar OH1 12345678  RSSI=-58
→ Polar device matched. Stopping scan.
BLE connected.
Subscribed to HR notifications.
{"athleteId":1,"hr":72,"temp":34.6,"steps":0,"dist":0.0,"speed":0.00}
{"athleteId":1,"hr":72,"temp":34.6,"steps":0,"dist":0.0,"speed":0.00}
...
```

If `MPU-6050: not detected` or `MLX90614: not detected` appears, the firmware
will still run and post whichever sensors **are** present — those fields are
just omitted from the JSON.

## Seeing it in the app

The firmware sends `ATHLETE_ID` (default `1`, Alexandru Popescu in the seed
data).
Log in as Popescu (`athlete@athlete.com` / `athlete`) or as the coach
(`coach@athleteflow.com` / `Coach123!`) and open his profile. The Live
Training Panel will flip from "Waiting for wristband…" to "Wristband
connected" within ~1 second of the first POST.

Click **Start Training** to begin recording a session. The charts populate in
real time; **Stop & Save** writes the session to the DB.

## Troubleshooting

### `POST connect failed` on serial

ESP32 can't reach your laptop. Check:
- Both devices on the same WiFi.
- `INGEST_MDNS_HOST` matches your laptop's local hostname, or
  `INGEST_HOST_FALLBACK` is its LAN IP (never `localhost`).
- Firewall isn't blocking inbound TCP/3000 (macOS: System Settings → Network
  → Firewall).
- Next.js is actually running (`curl http://localhost:3000`).

### `POST HTTP/1.0 401 Unauthorized`

`INGEST_SECRET` in the firmware does not match `ESP32_INGEST_SECRET` in
`.env`. Either value changed; re-flash or restart the app.

### Serial says `No Polar device found.`

- OH1 is asleep — tap it or strap it on.
- OH1 is paired with your phone's Polar Flow / Beat app — force-quit the app
  or disable Bluetooth on the phone.

### The sketch won't compile: "text section exceeds available space in board"

Switch to *Tools → Partition Scheme → Minimal SPIFFS (1.9 MB APP)*. Default
ESP32-C3 partition is only 1.28 MB, which is tight once BLE + WiFi + sensors
are all linked in.

### ESP32 reboots after flashing with "partition table error"

The previously selected partition scheme was for an 8 MB flash but the chip
is 4 MB. Set *Flash Size → 4 MB* and *Partition Scheme → Minimal SPIFFS* (or
Default), then flash again with *Erase All Flash Before Sketch Upload →
Enabled*.

### Nothing prints on Serial at all

*Tools → USB CDC On Boot → Enabled*. Re-flash.
