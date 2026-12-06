"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Shield,
  Mail,
  Lock,
  User,
  GraduationCap,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [skillLevel, setSkillLevel] = useState<"Beginner" | "Intermediate" | "Advanced" | "Expert">(
    "Beginner"
  );
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          username,
          fullName,
          collegeName,
          skillLevel,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Registration failed.");
        return;
      }

      if (payload.requiresEmailConfirmation) {
        setConfirmationSent(true);
        return;
      }

      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInErr) {
        setConfirmationSent(true);
        return;
      }

      await fetch("/api/auth/bootstrap-session", { method: "POST" });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-cyber-grid flex flex-col items-center justify-center p-4 py-10">
      <Link
        href="/"
        className="mb-6 text-sm font-medium text-neutral-400 hover:text-white transition-colors"
      >
        &larr; Back to CyberQuest Home
      </Link>

      <Card className="w-full max-w-lg border-neutral-800 bg-[#0a0a0a] accent-glow">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-black">
            <Shield className="h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Create Your Analyst Account</CardTitle>
          <CardDescription>
            Join CyberQuest to earn XP, solve cyber mysteries, and compete on college leaderboards.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {confirmationSent ? (
            <div className="rounded-xl border border-white/25 bg-white/5 p-5 text-center space-y-3">
              <CheckCircle2 className="h-8 w-8 text-white mx-auto" />
              <h3 className="font-semibold text-white">Verify Your Email Address</h3>
              <p className="text-xs text-neutral-300 leading-relaxed">
                We sent a verification link to <span className="font-mono text-white">{email}</span>. Click the link to activate your account and unlock your dashboard.
              </p>
              <Button variant="outline" asChild className="mt-2">
                <Link href="/login">Go to Sign In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-white/30 bg-white/10 px-3 py-2.5 text-xs text-white">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Username *</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
                    <Input
                      required
                      minLength={3}
                      maxLength={30}
                      placeholder="cyber_hawk"
                      className="pl-9"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Full Name</label>
                  <Input
                    placeholder="Alex Rivera"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Email *</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
                  <Input
                    type="email"
                    required
                    placeholder="you@university.edu"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">
                    College / Organization
                  </label>
                  <div className="relative">
                    <GraduationCap className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
                    <Input
                      placeholder="State Tech University"
                      className="pl-9"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">Skill Level</label>
                  <select
                    value={skillLevel}
                    onChange={(e) =>
                      setSkillLevel(
                        e.target.value as "Beginner" | "Intermediate" | "Advanced" | "Expert"
                      )
                    }
                    className="flex h-10 w-full rounded-lg border border-neutral-800 bg-black px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="Expert">Expert</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Password *</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
                  <Input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    className="pl-9"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating Account..." : "Register & Enter CyberQuest"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-neutral-400">
            Already registered?{" "}
            <Link href="/login" className="text-white hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
