import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { headers } from 'next/headers';

async function resolveAthlete(userId: string, athleteIdParam: string | null) {
  if (athleteIdParam) {
    // Caller supplied an explicit athleteId — verify the logged-in user owns it or is the coach
    const athlete = await prisma.athlete.findFirst({
      where: {
        id: Number(athleteIdParam),
        OR: [
          { userId },
          { coach: { userId } },
        ],
      },
      select: { id: true, esp32Port: true, polarDeviceId: true },
    });
    return athlete;
  }
  // No athleteId — look up by the logged-in user's own athlete profile
  return prisma.athlete.findUnique({
    where: { userId },
    select: { id: true, esp32Port: true, polarDeviceId: true },
  });
}

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const athleteId = request.nextUrl.searchParams.get('athleteId');
  const athlete = await resolveAthlete(session.user.id, athleteId);
  if (!athlete) return NextResponse.json({ error: 'Athlete not found' }, { status: 404 });

  return NextResponse.json({ esp32Port: athlete.esp32Port, polarDeviceId: athlete.polarDeviceId });
}

export async function PUT(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const athleteId = request.nextUrl.searchParams.get('athleteId');
  const athlete = await resolveAthlete(session.user.id, athleteId);
  if (!athlete) return NextResponse.json({ error: 'Athlete not found' }, { status: 404 });

  const body = await request.json();
  const { esp32Port, polarDeviceId } = body as { esp32Port?: string; polarDeviceId?: string };

  const updated = await prisma.athlete.update({
    where: { id: athlete.id },
    data: {
      ...(esp32Port !== undefined && { esp32Port }),
      ...(polarDeviceId !== undefined && { polarDeviceId }),
    },
    select: { esp32Port: true, polarDeviceId: true },
  });

  return NextResponse.json(updated);
}
