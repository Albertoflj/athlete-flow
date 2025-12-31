import { NextRequest, NextResponse } from 'next/server';

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://python-service:8000';

export async function GET() {
  try {
    const response = await fetch(`${PYTHON_SERVICE_URL}/health`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      // Add timeout for health checks
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Python service health check failed: ${response.statusText}`);
    }

    const data = await response.json();
    return NextResponse.json({
      ...data,
      python_service_url: PYTHON_SERVICE_URL,
      status: 'connected'
    });
  } catch (error) {
    console.error('Error checking Python service health:', error);
    return NextResponse.json(
      { 
        status: 'unhealthy',
        error: 'Python service is not available',
        details: error instanceof Error ? error.message : 'Unknown error',
        python_service_url: PYTHON_SERVICE_URL
      },
      { status: 503 }
    );
  }
}

