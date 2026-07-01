import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { headers } from 'next/headers';
import { getLatest } from '@/lib/esp32-bus';
import { getTrainingAthletes } from '@/lib/presence';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no',
};

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const athletes = await prisma.athlete.findMany({
    where: { coachId: coach.id },
    select: { id: true },
  });
  const athleteIds = new Set<number>(athletes.map((a) => a.id));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      const computeLive = () => {
        const live = getTrainingAthletes()
          .filter((entry) => athleteIds.has(entry.athleteId))
          .map((entry) => {
            const latest = getLatest(entry.athleteId);
            return {
              athleteId: entry.athleteId,
              sessionId: entry.sessionId,
              updatedAt: entry.updatedAt,
              hr: latest?.hr ?? null,
              temp: latest?.temp ?? null,
              steps: latest?.steps ?? null,
              speed: latest?.speed ?? null,
            };
          });
        return { live };
      };

      // Emit immediately so the coach UI doesn't stare at a blank screen.
      send(computeLive());

      const tick = setInterval(() => {
        send(computeLive());
      }, 2_000);

      // Heartbeat so proxies / browsers don't drop an idle stream
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 15_000);

      const close = () => {
        clearInterval(tick);
        clearInterval(heartbeat);
        try { controller.close(); } catch {}
      };

      request.signal.addEventListener('abort', close);
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
