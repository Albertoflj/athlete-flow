"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Role, Gender } from "@/generated/prisma/enums";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type SetupStep = "role" | "personal" | "profile";

export default function ProfileSetupPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [currentStep, setCurrentStep] = useState<SetupStep>("role");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [role, setRole] = useState<Role | "">("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [position, setPosition] = useState("");
  const [specialization, setSpecialization] = useState("");

  useEffect(() => {
    if (!isPending) {
      if (!session?.user) {
        router.push("/sign-in");
        return;
      }
      if (session.user.role !== "UNDETERMINED") {
        router.push("/dashboard");
        return;
      }
    }
  }, [session, isPending, router]);

  const handleRoleSelect = (selectedRole: Role) => {
    setRole(selectedRole);
    setCurrentStep("personal");
  };

  const handleNext = () => {
    if (currentStep === "personal") {
      setCurrentStep("profile");
    }
  };

  const handleBack = () => {
    if (currentStep === "profile") {
      setCurrentStep("personal");
    } else if (currentStep === "personal") {
      setCurrentStep("role");
    }
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/profile-setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role,
          phone: phone || undefined,
          dateOfBirth: dateOfBirth || undefined,
          gender: gender || undefined,
          height: role === "ATHLETE" && height ? parseFloat(height) : undefined,
          weight: role === "ATHLETE" && weight ? parseFloat(weight) : undefined,
          position: role === "ATHLETE" && position ? position : undefined,
          specialization: role === "COACH" && specialization ? specialization : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to complete profile setup");
      }

      router.refresh();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }

  if (isPending) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-neutral-950">
        <Spinner size="lg" className="text-white" />
      </main>
    );
  }

  if (!session?.user) {
    return null;
  }

  if (session.user.role !== "UNDETERMINED") {
    return null;
  }

  const steps = [
    { id: "role", label: "Role" },
    { id: "personal", label: "Personal Info" },
    { id: "profile", label: "Profile Details" },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-950 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">
            Complete Your Profile
          </CardTitle>
          <CardDescription className="text-center">
            Let&apos;s set up your account. This will only take a few minutes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-center flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                        index <= currentStepIndex
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <span className="mt-2 text-xs text-muted-foreground">
                      {step.label}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-2 ${
                        index < currentStepIndex
                          ? "bg-primary"
                          : "bg-muted"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {error}
            </div>
          )}

          {currentStep === "role" && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-2">
                  What best describes you?
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Choose the role that matches your primary use of the platform.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleRoleSelect("ATHLETE")}
                  className="p-6 border-2 rounded-lg hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="font-semibold text-lg mb-2">Athlete</div>
                  <div className="text-sm text-muted-foreground">
                    Track your performance, monitor your training sessions, and
                    receive personalized recommendations.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSelect("COACH")}
                  className="p-6 border-2 rounded-lg hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="font-semibold text-lg mb-2">Coach</div>
                  <div className="text-sm text-muted-foreground">
                    Monitor your athletes, track their progress, and manage
                    training sessions.
                  </div>
                </button>
              </div>
            </div>
          )}

          {currentStep === "personal" && (
            <form onSubmit={(e) => {
              e.preventDefault();
              handleNext();
            }} className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-2">
                  Personal Information
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Tell us a bit about yourself.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone <span className="text-muted-foreground">(Optional)</span></Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isLoading}
                  autoComplete="tel"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">Date of Birth <span className="text-muted-foreground">(Optional)</span></Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    disabled={isLoading}
                    autoComplete="bday"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gender">Gender <span className="text-muted-foreground">(Optional)</span></Label>
                  <Select
                    value={gender}
                    onValueChange={(value) => setGender(value as Gender)}
                    disabled={isLoading}
                  >
                    <SelectTrigger id="gender">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-between pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={isLoading}
                >
                  Back
                </Button>
                <Button type="submit" disabled={isLoading}>
                  Next
                </Button>
              </div>
            </form>
          )}

          {currentStep === "profile" && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-2">
                  Profile Details
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {role === "ATHLETE"
                    ? "Help us understand your athletic profile."
                    : "Tell us about your coaching background."}
                </p>
              </div>

              {role === "ATHLETE" && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="height">
                        Height (cm) <span className="text-muted-foreground">(Optional)</span>
                      </Label>
                      <Input
                        id="height"
                        type="number"
                        step="0.1"
                        placeholder="175"
                        value={height}
                        onChange={(e) => setHeight(e.target.value)}
                        disabled={isLoading}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="weight">
                        Weight (kg) <span className="text-muted-foreground">(Optional)</span>
                      </Label>
                      <Input
                        id="weight"
                        type="number"
                        step="0.1"
                        placeholder="70"
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="position">
                      Position <span className="text-muted-foreground">(Optional)</span>
                    </Label>
                    <Input
                      id="position"
                      placeholder="e.g., Forward, Midfielder, Point Guard"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </>
              )}

              {role === "COACH" && (
                <div className="space-y-2">
                  <Label htmlFor="specialization">
                    Specialization <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Textarea
                    id="specialization"
                    placeholder="e.g., Endurance training, Strength and conditioning, Youth development"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    disabled={isLoading}
                    rows={3}
                  />
                </div>
              )}

              <div className="flex justify-between pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={isLoading}
                >
                  Back
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Completing..." : "Complete Setup"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

