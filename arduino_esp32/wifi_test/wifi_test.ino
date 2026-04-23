#include <WiFi.h>

const char* ssid     = "CB005.STUDENT";
const char* password = "studentfiir";

void printRssiQuality(int rssi) {
  const char* q;
  if      (rssi >= -50) q = "excellent";
  else if (rssi >= -60) q = "very good";
  else if (rssi >= -70) q = "good";
  else if (rssi >= -80) q = "weak";
  else                  q = "very weak";
  Serial.printf("  RSSI: %d dBm (%s)\n", rssi, q);
}

void setup() {
  Serial.begin(115200);
  delay(1500);

  Serial.println();
  Serial.println("=== ESP32-C3 Wi-Fi Test ===");

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(100);

  // 1) Scan — confirms radio works and that the target SSID is visible
  Serial.println("\nScanning for networks...");
  int n = WiFi.scanNetworks();
  Serial.printf("Found %d networks:\n", n);
  bool targetSeen = false;
  int targetRssi = 0;
  for (int i = 0; i < n; i++) {
    String s = WiFi.SSID(i);
    int r    = WiFi.RSSI(i);
    Serial.printf("  %2d: %-32s %4d dBm  ch%2d\n", i + 1, s.c_str(), r, WiFi.channel(i));
    if (s == ssid) { targetSeen = true; targetRssi = r; }
  }
  if (targetSeen) {
    Serial.printf("\n\"%s\" visible at %d dBm — attempting connection.\n", ssid, targetRssi);
  } else {
    Serial.printf("\nWARNING: \"%s\" not seen in scan. Will still try to connect.\n", ssid);
  }

  // 2) Connect
  Serial.printf("\nConnecting to %s", ssid);
  WiFi.begin(ssid, password);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Connected!");
    Serial.printf("  IP:      %s\n", WiFi.localIP().toString().c_str());
    Serial.printf("  Gateway: %s\n", WiFi.gatewayIP().toString().c_str());
    Serial.printf("  MAC:     %s\n", WiFi.macAddress().c_str());
    Serial.printf("  Channel: %d\n", WiFi.channel());
    printRssiQuality(WiFi.RSSI());
  } else {
    Serial.printf("Failed to connect. Status code: %d\n", WiFi.status());
    Serial.println("Common causes: wrong password, 5 GHz-only AP, MAC filtering, captive portal.");
  }
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[%lus] connected — ", millis() / 1000);
    printRssiQuality(WiFi.RSSI());
  } else {
    Serial.println("disconnected, retrying...");
    WiFi.reconnect();
  }
  delay(3000);
}
