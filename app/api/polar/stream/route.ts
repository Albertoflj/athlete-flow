import { NextRequest, NextResponse } from 'next/server';

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://python-service:8000';

export async function GET(
  request: NextRequest,
  { params }: { params: { deviceId?: string } }
) {
  const searchParams = request.nextUrl.searchParams;
  const deviceId = searchParams.get('deviceId') || '0870663E';

  try {
    const response = await fetch(`${PYTHON_SERVICE_URL}/polar/stream/${deviceId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          const errorData = JSON.stringify({
            type: 'error',
            timestamp: new Date().toISOString(),
            error: `Polar stream failed: ${errorText}`,
          });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    console.error('Error streaming Polar data:', error);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const errorData = JSON.stringify({
          type: 'error',
          timestamp: new Date().toISOString(),
          error: `Failed to connect to Python service: ${error instanceof Error ? error.message : 'Unknown error'}. Make sure the Python service is running.`,
        });
        controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }
}
