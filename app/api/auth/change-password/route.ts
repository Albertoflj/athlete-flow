import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";

export async function PATCH(req: NextRequest) {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { currentPassword, newPassword } = await req.json();
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
  }

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id, providerId: "credential" },
  });
  if (!account?.password) {
    return NextResponse.json({ error: "No password account found" }, { status: 400 });
  }

  const valid = await bcrypt.compare(currentPassword, account.password);
  if (!valid) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
  }

  const hash = await bcrypt.hash(newPassword, 12);
  await prisma.account.update({
    where: { id: account.id },
    data: { password: hash, updatedAt: new Date() },
  });

  return NextResponse.json({ success: true });
}
