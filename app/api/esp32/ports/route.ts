import { NextResponse } from 'next/server';

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://python-service:8000';

export async function GET() {
  try {
    const response = await fetch(`${PYTHON_SERVICE_URL}/esp32/ports`);
    if (!response.ok) {
      return NextResponse.json({ ports: [], error: 'Python service error' }, { status: 502 });
    }
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { ports: [], error: `Cannot reach Python service: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 503 },
    );
  }
}
