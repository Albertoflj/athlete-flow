"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession, signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function DashboardHeader() {
  const router = useRouter();
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;

  async function handleSignOut() {
    await signOut();
    router.push("/sign-in");
  }

  return (
    <header className="border-b border-neutral-800 px-8 py-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <span className="text-lg font-bold tracking-tight">
          athlete<span className="text-primary">flow</span>
        </span>
        <div className="flex items-center gap-2">
          {role !== "ATHLETE" && (
            <Link href="/polar">
              <Button variant="outline" size="sm">Polar Device</Button>
            </Link>
          )}
          <Button variant="ghost" size="sm" onClick={handleSignOut}>Log Out</Button>
        </div>
      </div>
    </header>
  );
}
