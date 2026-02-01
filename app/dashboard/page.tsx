"use client";

import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect } from "react";

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending) {
      if (!session?.user) {
        router.push("/sign-in");
      } else if (session.user.role === "UNDETERMINED") {
        router.push("/profile-setup");
      }
    }
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <main className="flex items-center justify-center h-screen bg-neutral-950 text-white">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (!session?.user || session.user.role === "UNDETERMINED") {
    return null;
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <Link href="/profile">
            <Button variant="outline">Edit Profile</Button>
          </Link>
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

