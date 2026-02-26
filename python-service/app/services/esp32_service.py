import asyncio
import re
import serial
import serial.tools.list_ports
from datetime import datetime
from typing import AsyncIterator, Dict, Any


class Esp32Service:
    def list_ports(self) -> list[Dict[str, str]]:
        """Return all available serial ports (helps user find the ESP32 BT port)."""
        return [
            {"port": p.device, "description": p.description or p.device}
            for p in serial.tools.list_ports.comports()
        ]

    async def stream_data(self, port: str, baudrate: int = 115200) -> AsyncIterator[Dict[str, Any]]:
        """
        Async generator that opens a serial port and streams parsed sensor data.
        Handles the ESP32 plain-text format: "36.5°C"
        Yields dicts like {"temp": 36.5, "timestamp": "..."} on each reading.
        """
        def _open_serial() -> serial.Serial:
            return serial.Serial(port, baudrate, timeout=2)

        def _read_line(ser: serial.Serial) -> bytes:
            return ser.readline()

        ser = await asyncio.to_thread(_open_serial)
        try:
            while True:
                raw = await asyncio.to_thread(_read_line, ser)
                line = raw.decode("utf-8", errors="replace").strip()
                if not line:
                    continue
                m = re.search(r"([\d.]+)\s*\u00b0?C", line)
                if m:
                    yield {
                        "temp": float(m.group(1)),
                        "timestamp": datetime.now().isoformat(),
                    }
                else:
                    # Forward raw line so caller knows the device is alive
                    yield {
                        "raw": line,
                        "timestamp": datetime.now().isoformat(),
                    }
        finally:
            await asyncio.to_thread(ser.close)
