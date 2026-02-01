import { NextResponse } from 'next/server';

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://python-service:8000';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const timeout = searchParams.get('timeout') ?? '10';
  try {
    const response = await fetch(
      `${PYTHON_SERVICE_URL}/polar/scan?timeout=${timeout}`,
      { cache: 'no-store' }
    );
    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error('Polar scan error:', error);
    return NextResponse.json(
      {
        devices: [],
        error: `Failed to reach Python service: ${error instanceof Error ? error.message : 'Unknown error'}. Ensure the Python service is running.`,
      },
      { status: 502 }
    );
  }
}
