import asyncio
from bleak import BleakScanner
from polar_python import PolarDevice, MeasurementSettings, SettingType, ECGData, ACCData, HRData
from polar_python.constants import PPIData
from datetime import datetime
from typing import AsyncIterator, Dict, Any, Optional
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class PolarService:
    def __init__(self):
        self.polar_device: Optional[PolarDevice] = None
        self.device_id = None
        self.is_connected = False
        self.data_queue = asyncio.Queue()
        self.ble_device = None
    
    def _enqueue(self, data_type: str, data_value: Dict[str, Any]):
        asyncio.create_task(self.data_queue.put({
            "type": data_type,
            "timestamp": datetime.now().isoformat(),
            "data": data_value
        }))
    
    async def connect(self, device_id: str):
        try:
            if self.is_connected and self.device_id == device_id:
                logger.info(f"Already connected to device {device_id}")
                return
            
            if self.is_connected:
                await self.disconnect()
            
            self.device_id = device_id
            
            logger.info(f"Scanning for Polar device: {device_id}")
            import platform
            import os
            
            try:
                self.ble_device = await BleakScanner.find_device_by_address(device_id, timeout=10.0)
            except FileNotFoundError as e:
                is_macos = platform.system() == "Darwin"
                is_docker = os.path.exists("/.dockerenv")
                
                if is_macos and is_docker:
                    error_msg = (
                        f"Bluetooth adapter not accessible: {str(e)}\n\n"
                        "On macOS, Docker containers cannot access the built-in Bluetooth adapter.\n\n"
                        "Solutions:\n"
                        "1. Use a USB Bluetooth adapter compatible with Linux/BlueZ and pass it to the container\n"
                        "2. Run the Python service natively: cd python-service && ./run-native.sh\n"
                        "3. Use a Linux machine or VM where Bluetooth passthrough works better"
                    )
                else:
                    error_msg = (
                        f"Bluetooth adapter not accessible: {str(e)}\n"
                        "Make sure Bluetooth is enabled and the adapter is available."
                    )
                logger.error(error_msg)
                raise Exception(error_msg) from e
            except OSError as e:
                if "No such file or directory" in str(e):
                    is_macos = platform.system() == "Darwin"
                    is_docker = os.path.exists("/.dockerenv")
                    
                    if is_macos and is_docker:
                        error_msg = (
                            f"Bluetooth adapter not accessible: {str(e)}\n\n"
                            "On macOS, Docker containers cannot access the built-in Bluetooth adapter.\n\n"
                            "Solutions:\n"
                            "1. Use a USB Bluetooth adapter compatible with Linux/BlueZ and pass it to the container\n"
                            "2. Run the Python service natively: cd python-service && ./run-native.sh\n"
                            "3. Use a Linux machine or VM where Bluetooth passthrough works better"
                        )
                    else:
                        error_msg = (
                            f"Bluetooth adapter not accessible: {str(e)}\n"
                            "Make sure Bluetooth is enabled and the adapter is available."
                        )
                    logger.error(error_msg)
                    raise Exception(error_msg) from e
                raise
            
            if self.ble_device is None:
                raise Exception(f"Device {device_id} not found. Make sure it's powered on and in range.")
            
            logger.info(f"Found device: {self.ble_device.name or device_id}")
            
            def data_callback(data):
                if data is None:
                    return
                if isinstance(data, ECGData):
                    self._enqueue("ecg", {"samples": data.data, "timestamp": data.timestamp})
                elif isinstance(data, ACCData):
                    self._enqueue("acc", {"data": data.data, "timestamp": data.timestamp})
                elif isinstance(data, PPIData):
                    hr = data.samples[-1].hr if data.samples else None
                    self._enqueue("ppi", {"heartRate": hr, "samples": [{"hr": s.hr, "ppi": s.ppi} for s in data.samples]})
                    if hr is not None:
                        self._enqueue("hr", {"heartRate": hr, "rr_intervals": [s.ppi / 1000.0 for s in data.samples if s.ppi]})
                else:
                    self._enqueue("unknown", {"value": str(data)})
            
            def heartrate_callback(data: HRData):
                self._enqueue("hr", {"heartRate": data.heartrate, "rr_intervals": data.rr_intervals})
            
            logger.info(f"Connecting to Polar device: {device_id}")
            self.polar_device = PolarDevice(self.ble_device, data_callback, heartrate_callback)
            await self.polar_device.__aenter__()
            self.is_connected = True
            
            await self.polar_device.start_heartrate_stream()
            logger.info("Started BLE heart rate stream")
            
            available_features = await self.polar_device.available_features()
            logger.info(f"Available features: {available_features}")
            
            if "ECG" in available_features:
                ecg_settings = MeasurementSettings(
                    measurement_type="ECG",
                    settings=[
                        SettingType(type="SAMPLE_RATE", values=[130]),
                        SettingType(type="RESOLUTION", values=[14]),
                    ],
                )
                await self.polar_device.start_stream(ecg_settings)
                logger.info("Started ECG stream")
            
            if "PPG" in available_features:
                try:
                    settings = await self.polar_device.request_stream_settings("PPG")
                    await self.polar_device.start_stream(settings)
                    logger.info("Started PPG stream")
                except Exception as e:
                    logger.warning(f"Could not start PPG stream: {e}")
            
            if "PPI" in available_features:
                try:
                    settings = await self.polar_device.request_stream_settings("PPI")
                    await self.polar_device.start_stream(settings)
                    logger.info("Started PPI stream")
                except Exception as e:
                    logger.warning(f"Could not start PPI stream: {e}")
            
            if "ACC" in available_features:
                acc_settings = MeasurementSettings(
                    measurement_type="ACC",
                    settings=[
                        SettingType(type="SAMPLE_RATE", values=[50]),
                    ],
                )
                await self.polar_device.start_stream(acc_settings)
                logger.info("Started ACC stream")
            
            logger.info(f"Successfully connected to device {device_id}")
            
        except Exception as e:
            logger.error(f"Error connecting to Polar device: {e}")
            self.is_connected = False
            raise
    
    async def disconnect(self):
        try:
            if self.polar_device and self.is_connected:
                try:
                    await self.polar_device.stop_heartrate_stream()
                except Exception:
                    pass
                for stream in ("ECG", "PPG", "PPI", "ACC"):
                    try:
                        await self.polar_device.stop_stream(stream)
                    except Exception:
                        pass
                await self.polar_device.__aexit__(None, None, None)
                self.is_connected = False
                logger.info("Disconnected from Polar device")
        except Exception as e:
            logger.error(f"Error disconnecting: {e}")
        finally:
            self.polar_device = None
            self.ble_device = None
            self.device_id = None
    
    async def stream_data(self, device_id: str) -> AsyncIterator[Dict[str, Any]]:
        if not self.is_connected or self.device_id != device_id:
            await self.connect(device_id)
        
        try:
            while self.is_connected:
                try:
                    data = await asyncio.wait_for(self.data_queue.get(), timeout=1.0)
                    yield data
                except asyncio.TimeoutError:
                    yield {
                        "type": "heartbeat",
                        "timestamp": datetime.now().isoformat(),
                        "status": "connected"
                    }
        except Exception as e:
            logger.error(f"Error in stream_data: {e}")
            yield {
                "type": "error",
                "timestamp": datetime.now().isoformat(),
                "error": str(e)
            }
