#!/bin/bash
set -e

echo "Starting D-Bus..."
mkdir -p /var/run/dbus
dbus-daemon --system --fork

echo "Starting Bluetooth service..."
bluetoothd --debug &

echo "Waiting for Bluetooth to be ready..."
sleep 2

echo "Checking Bluetooth adapter..."
hciconfig hci0 up 2>/dev/null || echo "Warning: Could not bring up hci0 adapter. This is expected on macOS Docker."

echo "Starting application..."
exec "$@"
