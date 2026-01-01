"use client";

import { useRouter } from "next/navigation";
import { useSession, signOut } from "@/lib/auth-client";
import { Spinner } from "@/components/ui/spinner";
import { useEffect } from "react";

export default function Home() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending && session?.user) {
      if (session.user.role === "UNDETERMINED") {
        router.push("/profile-setup");
      } else {
        router.push("/dashboard");
      }
    }
  }, [session, isPending, router]);

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  if (isPending) {
    return (
      <main className="flex items-center justify-center h-screen bg-neutral-950 text-white">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (session?.user) {
    return null;
  }

  return (
    <main className="flex flex-col items-center justify-center h-screen bg-neutral-950 text-white gap-6">
      {session?.user && (
        <div className="text-lg">
          You are <span className="font-semibold capitalize">{session.user.role?.toLowerCase()}</span>
        </div>
      )}
      <div className="flex gap-4">
        {session?.user ? (
          <button
            onClick={handleSignOut}
            className="bg-white text-black font-medium px-6 py-2 rounded-md hover:bg-gray-200">
            Log Out
          </button>
        ) : (
          <>
            <button
              onClick={() => router.push("/sign-up")}
              className="bg-white text-black font-medium px-6 py-2 rounded-md hover:bg-gray-200">
              Sign Up
            </button>
            <button
              onClick={() => router.push("/sign-in")}
              className="border border-white text-white font-medium px-6 py-2 rounded-md hover:bg-neutral-800">
              Sign In
            </button>
          </>
        )}
      </div>
    </main>
  );
}