"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

interface PolarData {
  type: string;
  timestamp: string;
  data?: any;
  error?: string;
  status?: string;
}

interface ScannedDevice {
  address: string;
  name: string;
}

export default function PolarPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [isConnected, setIsConnected] = useState(false);
  const [data, setData] = useState<PolarData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scannedDevices, setScannedDevices] = useState<ScannedDevice[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  const scan = async () => {
    setScanError(null);
    setScannedDevices([]);
    setScanning(true);
    try {
      const res = await fetch("/api/polar/scan?timeout=10");
      const json = await res.json();
      if (json.error) {
        setScanError(json.error);
      } else {
        setScannedDevices(json.devices || []);
      }
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const connect = () => {
    if (!deviceId.trim()) {
      setError("Select or enter a device address first.");
      return;
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setError(null);
    setIsConnected(true);

    const eventSource = new EventSource(
      `/api/polar/stream?deviceId=${encodeURIComponent(deviceId.trim())}`
    );

    eventSource.onmessage = (event) => {
      try {
        const polarData: PolarData = JSON.parse(event.data);
        
        if (polarData.type === "error" || polarData.error) {
          setError(polarData.error || "Connection error occurred");
          setIsConnected(false);
          eventSource.close();
          return;
        }
        
        setData((prev) => {
          const newData = [polarData, ...prev].slice(0, 100);
          return newData;
        });
      } catch (err) {
        console.error("Error parsing Polar data:", err);
      }
    };

    eventSource.onerror = (err) => {
      console.error("EventSource error:", err);
      setError("Connection error. Please check if the device is connected and the Python service is running.");
      setIsConnected(false);
      eventSource.close();
    };

    eventSourceRef.current = eventSource;
  };

  const disconnect = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsConnected(false);
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  if (isPending) {
    return (
      <main className="flex items-center justify-center h-screen bg-neutral-950 text-white">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (!session?.user) {
    return null;
  }

  const latestEcg = data.find((d) => d.type === "ecg");
  const latestAcc = data.find((d) => d.type === "acc");
  const latestHr = data.find((d) => d.type === "hr");

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Polar Device Monitor</h1>
            <p className="text-muted-foreground">
              {deviceId ? `Device: ${deviceId}` : "Select or enter your Polar OH1 address"}
            </p>
          </div>
          <div className="flex gap-2">
            {!isConnected ? (
              <Button onClick={connect} className="bg-blue-600 hover:bg-blue-700" disabled={!deviceId.trim()}>
                Connect
              </Button>
            ) : (
              <Button onClick={disconnect} variant="destructive">
                Disconnect
              </Button>
            )}
            <Link href="/dashboard">
              <Button variant="outline">Back to Dashboard</Button>
            </Link>
          </div>
        </div>

        <Card className="p-6 mb-6 bg-neutral-900 border-neutral-800">
          <h3 className="text-lg font-semibold mb-3">Pair your Polar OH1</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Wear your Polar OH1 and turn it on. Then scan for nearby BLE devices or enter its address if you know it.
          </p>
          <div className="flex flex-wrap gap-2 items-end mb-4">
            <div className="flex-1 min-w-[200px]">
              <Label htmlFor="device-id" className="text-muted-foreground">Device address</Label>
              <Input
                id="device-id"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="e.g. 08:70:66:3E:AB:CD or 0870663E"
                className="mt-1 bg-neutral-800 border-neutral-700"
              />
            </div>
            <Button onClick={scan} variant="outline" disabled={scanning}>
              {scanning ? "Scanning…" : "Scan for devices"}
            </Button>
          </div>
          {scanError && (
            <p className="text-amber-400 text-sm mb-3">{scanError}</p>
          )}
          {scannedDevices.length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Click a device to use it:</p>
              <ul className="space-y-1 max-h-48 overflow-y-auto">
                {scannedDevices.map((d) => (
                  <li key={d.address}>
                    <button
                      type="button"
                      onClick={() => setDeviceId(d.address)}
                      className={`text-left w-full px-3 py-2 rounded text-sm transition-colors ${
                        deviceId === d.address
                          ? "bg-blue-600 text-white"
                          : "bg-neutral-800 hover:bg-neutral-700 text-muted-foreground"
                      }`}
                    >
                      <span className="font-medium">{d.name}</span>
                      <span className="ml-2 text-xs opacity-80">{d.address}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {error && (
          <Card className="p-4 mb-6 bg-red-950 border-red-800">
            <p className="text-red-200 whitespace-pre-wrap">{error}</p>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="p-6 bg-neutral-900 border-neutral-800">
            <h3 className="text-lg font-semibold mb-2 text-blue-400">Heart Rate</h3>
            {latestHr ? (
              <div>
                <p className="text-3xl font-bold text-amber-400">
                  {latestHr.data?.heartRate || latestHr.data || "N/A"} BPM
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  {new Date(latestHr.timestamp).toLocaleTimeString()}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </Card>

          <Card className="p-6 bg-neutral-900 border-neutral-800">
            <h3 className="text-lg font-semibold mb-2 text-blue-400">ECG</h3>
            {latestEcg ? (
              <div>
                <p className="text-sm text-muted-foreground">
                  {JSON.stringify(latestEcg.data, null, 2)}
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  {new Date(latestEcg.timestamp).toLocaleTimeString()}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </Card>

          <Card className="p-6 bg-neutral-900 border-neutral-800">
            <h3 className="text-lg font-semibold mb-2 text-blue-400">Accelerometer</h3>
            {latestAcc ? (
              <div>
                <p className="text-sm text-muted-foreground">
                  {JSON.stringify(latestAcc.data, null, 2)}
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  {new Date(latestAcc.timestamp).toLocaleTimeString()}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground">No data</p>
            )}
          </Card>
        </div>

        <Card className="p-6 bg-neutral-900 border-neutral-800">
          <h3 className="text-lg font-semibold mb-4">Raw Data Stream</h3>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {data.length === 0 ? (
              <p className="text-muted-foreground">No data received yet. Click Connect to start streaming.</p>
            ) : (
              data.map((item, index) => (
                <div
                  key={index}
                  className="p-3 bg-neutral-800 rounded text-sm font-mono"
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-blue-400 font-semibold">{item.type.toUpperCase()}</span>
                    <span className="text-muted-foreground text-xs">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <pre className="text-xs text-muted-foreground overflow-x-auto">
                    {JSON.stringify(item, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
