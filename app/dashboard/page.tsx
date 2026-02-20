"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import AthleteView from "@/components/dashboard/AthleteView";
import CoachView from "@/components/dashboard/CoachView";

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending && !session?.user) router.push("/sign-in");
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <main className="flex items-center justify-center h-screen bg-neutral-950">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (!session?.user) return null;

  const role = (session.user as any).role;

  return role === "ATHLETE"
    ? <AthleteView user={session.user} />
    : <CoachView   user={session.user} />;
}
