from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from bleak import BleakScanner
import asyncio
import json
from app.services.polar_service import PolarService
from app.services.esp32_service import Esp32Service

app = FastAPI(title="Athlete Flow Python Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

polar_service = PolarService()
esp32_service = Esp32Service()

@app.get("/polar/scan")
async def scan_polar_devices(timeout: int = 10):
    try:
        devices = await BleakScanner.discover(timeout=float(timeout))
        result = [
            {"address": d.address, "name": d.name or "Unknown"}
            for d in devices
        ]
        return {"devices": result}
    except FileNotFoundError as e:
        return {"devices": [], "error": "Bluetooth adapter not available. Run the Python service natively (e.g. ./run-native.sh) for BLE scan on this host."}
    except Exception as e:
        return {"devices": [], "error": str(e)}

@app.get("/health")
async def health():
    return {"status": "healthy", "service": "python-service"}

@app.get("/polar/stream/{device_id}")
async def stream_polar_data(device_id: str):
    async def generate():
        try:
            async for data in polar_service.stream_data(device_id):
                yield f"data: {json.dumps(data)}\n\n"
        except Exception as e:
            error_data = {"error": str(e), "type": "connection_error"}
            yield f"data: {json.dumps(error_data)}\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

@app.post("/polar/connect/{device_id}")
async def connect_polar(device_id: str):
    try:
        await polar_service.connect(device_id)
        return {"status": "connected", "device_id": device_id}
    except Exception as e:
        return {"status": "error", "error": str(e)}, 500

@app.get("/esp32/ports")
async def list_esp32_ports():
    return {"ports": esp32_service.list_ports()}

@app.get("/esp32/stream")
async def stream_esp32_data(port: str, baudrate: int = 115200):
    async def generate():
        try:
            async for data in esp32_service.stream_data(port, baudrate):
                yield f"data: {json.dumps(data)}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

@app.post("/polar/disconnect")
async def disconnect_polar():
    try:
        await polar_service.disconnect()
        return {"status": "disconnected"}
    except Exception as e:
        return {"status": "error", "error": str(e)}, 500
