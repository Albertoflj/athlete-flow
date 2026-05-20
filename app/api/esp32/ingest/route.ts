import { NextRequest, NextResponse } from 'next/server';
import { publish, type Esp32Reading } from '@/lib/esp32-bus';

const SECRET = process.env.ESP32_INGEST_SECRET;

export async function POST(request: NextRequest) {
  if (!SECRET) {
    return NextResponse.json({ error: 'ESP32_INGEST_SECRET not configured' }, { status: 500 });
  }

  const auth = request.headers.get('authorization');
  if (auth !== `Bearer ${SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: Partial<Esp32Reading>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const athleteId = Number(body.athleteId);
  if (!Number.isFinite(athleteId)) {
    return NextResponse.json({ error: 'athleteId required' }, { status: 400 });
  }

  const reading: Esp32Reading = {
    athleteId,
    hr: typeof body.hr === 'number' ? body.hr : undefined,
    temp: typeof body.temp === 'number' ? body.temp : undefined,
    steps: typeof body.steps === 'number' ? body.steps : undefined,
    dist: typeof body.dist === 'number' ? body.dist : undefined,
    speed: typeof body.speed === 'number' ? body.speed : undefined,
    cad: typeof body.cad === 'number' ? body.cad : undefined,
    sprints: typeof body.sprints === 'number' ? body.sprints : undefined,
    gx: typeof body.gx === 'number' ? body.gx : undefined,
    gy: typeof body.gy === 'number' ? body.gy : undefined,
    gz: typeof body.gz === 'number' ? body.gz : undefined,
    receivedAt: Date.now(),
  };

  publish(reading);
  return NextResponse.json({ ok: true });
}
