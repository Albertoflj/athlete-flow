import { NextRequest } from 'next/server';

const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://python-service:8000';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no',
};

function errorStream(message: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: message })}\n\n`));
      controller.close();
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

export async function GET(request: NextRequest) {
  const port = request.nextUrl.searchParams.get('port');
  if (!port) return errorStream('Missing ?port= query param');

  try {
    const response = await fetch(
      `${PYTHON_SERVICE_URL}/esp32/stream?port=${encodeURIComponent(port)}`,
      { headers: { 'Accept': 'text/event-stream' } },
    );

    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      return errorStream(`ESP32 stream failed: ${text}`);
    }

    return new Response(response.body, { headers: SSE_HEADERS });
  } catch (error) {
    return errorStream(
      `Failed to connect to Python service: ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
}
