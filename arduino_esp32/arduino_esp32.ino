#include "BluetoothSerial.h"
#include <OneWire.h>
#include <DallasTemperature.h>

#define ONE_WIRE_BUS 5  // GPIO pin connected to data line

OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);
BluetoothSerial SerialBT;

void setup() {
  Serial.begin(115200);
  sensors.begin();
  SerialBT.begin("ESP32-Temp"); // BT device name
  Serial.println("Ready!");
}

void loop() {
  sensors.requestTemperatures();
  float tempC = sensors.getTempCByIndex(0);

  String data = String(tempC) + "°C\n";
  
  SerialBT.print(data);   // Send over Bluetooth
  Serial.print(data);     // Also print to USB serial for debugging

  delay(500); // Send every 2 seconds
}