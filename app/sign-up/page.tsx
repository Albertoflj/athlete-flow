"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUp, useSession } from "@/lib/auth-client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type Role = "ATHLETE" | "COACH";
type Gender = "MALE" | "FEMALE";

const inputCls = "bg-neutral-900 border-neutral-800 text-white placeholder:text-neutral-500 h-11";

export default function SignUpPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [role, setRole] = useState<Role | null>(null);

  // Athlete-specific fields
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [gender, setGender] = useState<Gender | "">("");

  useEffect(() => {
    if (!isPending && session?.user) {
      router.push("/dashboard");
    }
  }, [session, isPending, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!role) return;

    setError(null);
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;

    const res = await signUp.email({
      firstName,
      lastName,
      name: `${firstName} ${lastName}`,
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });

    if (res.error) {
      setIsLoading(false);
      setError(res.error.message || "Something went wrong.");
      return;
    }

    const setupRes = await fetch("/api/profile-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role,
        dateOfBirth: dateOfBirth || undefined,
        gender: gender || undefined,
        height: role === "ATHLETE" && height ? parseFloat(height) : undefined,
        weight: role === "ATHLETE" && weight ? parseFloat(weight) : undefined,
      }),
    });

    setIsLoading(false);

    if (!setupRes.ok) {
      const data = await setupRes.json();
      setError(data.error || "Failed to set up profile.");
      return;
    }

    router.push("/dashboard");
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
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            athlete<span className="text-primary">flow</span>
          </h1>
          <p className="text-neutral-400 mt-2 text-sm">Let&apos;s get you set up</p>
        </div>

        <p className="text-neutral-300 text-sm mb-3">I am a...</p>
        <div className="grid grid-cols-2 gap-2 mb-6">
          <button
            type="button"
            onClick={() => setRole("ATHLETE")}
            className={`py-3 rounded-lg border text-sm font-medium transition-all ${
              role === "ATHLETE"
                ? "border-primary bg-primary/10 text-primary"
                : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
            }`}
          >
            Athlete
          </button>
          <button
            type="button"
            onClick={() => setRole("COACH")}
            className={`py-3 rounded-lg border text-sm font-medium transition-all ${
              role === "COACH"
                ? "border-primary bg-primary/10 text-primary"
                : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
            }`}
          >
            Coach
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              name="firstName"
              placeholder="First name"
              required
              disabled={isLoading}
              autoComplete="given-name"
              className={inputCls}
            />
            <Input
              name="lastName"
              placeholder="Last name"
              required
              disabled={isLoading}
              autoComplete="family-name"
              className={inputCls}
            />
          </div>
          <Input
            name="email"
            type="email"
            placeholder="Email"
            required
            disabled={isLoading}
            autoComplete="email"
            className={inputCls}
          />
          <Input
            name="password"
            type="password"
            placeholder="Password (min. 8 characters)"
            required
            minLength={8}
            disabled={isLoading}
            autoComplete="new-password"
            className={inputCls}
          />

          {role === "ATHLETE" && (
            <div className="pt-2 space-y-3">
              <p className="text-neutral-500 text-xs uppercase tracking-wider">About you — optional</p>

              <Input
                type="date"
                placeholder="Date of birth"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                disabled={isLoading}
                autoComplete="bday"
                className={inputCls}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  placeholder="Height (cm)"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  min={100}
                  max={250}
                  step={0.1}
                  disabled={isLoading}
                  className={inputCls}
                />
                <Input
                  type="number"
                  placeholder="Weight (kg)"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  min={30}
                  max={300}
                  step={0.1}
                  disabled={isLoading}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["MALE", "FEMALE"] as Gender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(gender === g ? "" : g)}
                    disabled={isLoading}
                    className={`py-2.5 rounded-lg border text-sm font-medium transition-all ${
                      gender === g
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
                    }`}
                  >
                    {g.charAt(0) + g.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Button
            type="submit"
            className="w-full h-11 mt-1"
            disabled={isLoading || !role}
          >
            {isLoading ? <Spinner size="sm" /> : "Create Account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-white hover:text-primary transition-colors">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
