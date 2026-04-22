import { NextRequest } from 'next/server';
import { getLatest, subscribe } from '@/lib/esp32-bus';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no',
};

export async function GET(request: NextRequest) {
  const athleteIdRaw = request.nextUrl.searchParams.get('athleteId');
  const athleteId = Number(athleteIdRaw);
  if (!Number.isFinite(athleteId)) {
    return new Response('athleteId required', { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      // Prime with latest value so a new subscriber doesn't stare at a blank screen
      const latest = getLatest(athleteId);
      if (latest) send(latest);

      const unsubscribe = subscribe(athleteId, send);

      // Heartbeat so proxies / browsers don't drop an idle stream
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 15_000);

      const close = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch {}
      };

      request.signal.addEventListener('abort', close);
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
