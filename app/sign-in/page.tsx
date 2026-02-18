"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, useSession } from "@/lib/auth-client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export default function SignInPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isPending && session?.user) {
      router.push("/dashboard");
    }
  }, [session, isPending, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);

    const res = await signIn.email({
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });

    setIsLoading(false);

    if (res.error) {
      setError(res.error.message || "Something went wrong.");
    } else {
      router.push("/dashboard");
    }
  }

  if (isPending) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-neutral-950">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (session?.user) {
    return null;
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-950 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            athlete<span className="text-primary">flow</span>
          </h1>
          <p className="text-neutral-400 mt-2 text-sm">Good to see you again</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            name="email"
            type="email"
            placeholder="Email"
            required
            disabled={isLoading}
            autoComplete="email"
            className="bg-neutral-900 border-neutral-800 text-white placeholder:text-neutral-500 h-11"
          />
          <Input
            name="password"
            type="password"
            placeholder="Password"
            required
            disabled={isLoading}
            autoComplete="current-password"
            className="bg-neutral-900 border-neutral-800 text-white placeholder:text-neutral-500 h-11"
          />
          <Button
            type="submit"
            className="w-full h-11 mt-1"
            disabled={isLoading}
          >
            {isLoading ? <Spinner size="sm" /> : "Sign In"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="text-white hover:text-primary transition-colors">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}
