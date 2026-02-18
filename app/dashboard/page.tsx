"use client";

import { useRouter } from "next/navigation";
import { useSession, signOut } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect } from "react";

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/sign-in");
    }
  }, [session, isPending, router]);

  async function handleSignOut() {
    await signOut();
    router.push("/sign-in");
  }

  if (isPending) {
    return (
      <main className="flex items-center justify-center h-screen bg-neutral-950 text-white">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (!session?.user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <div className="flex items-center gap-3">
            <Link href="/polar">
              <Button variant="outline">Polar Device</Button>
            </Link>
            <Button variant="ghost" onClick={handleSignOut}>
              Log Out
            </Button>
          </div>
        </div>
        <div className="text-lg">
          Welcome, {session.user.name || session.user.email}!
        </div>
        <div className="mt-4 text-muted-foreground">
          Your role: <span className="font-semibold capitalize">{session.user.role?.toLowerCase()}</span>
        </div>
      </div>
    </main>
  );
}

