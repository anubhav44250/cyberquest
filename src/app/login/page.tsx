"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Shield, Lock, Mail, ArrowRight, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSafeRedirectPath } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === "suspended"
      ? "Your account has been suspended by an administrator."
      : urlError === "auth_callback_failed"
      ? "Authentication verification failed. Please sign in again."
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInErr) {
        setError(signInErr.message);
        return;
      }

      await fetch("/api/auth/bootstrap-session", { method: "POST" });

      const safeNext = getSafeRedirectPath(nextPath);
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md border-neutral-800 bg-[#0a0a0a] accent-glow">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-black">
          <Shield className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl">Sign in to CyberQuest</CardTitle>
        <CardDescription>
          Access your analyst dashboard, tasks, labs, and competition standings.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-white/30 bg-white/10 px-3 py-2.5 text-xs text-white">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Email</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
              <Input
                type="email"
                required
                placeholder="analyst@university.edu"
                className="pl-9"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-neutral-300">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
              <Input
                type="password"
                required
                placeholder="••••••••"
                className="pl-9"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Authenticating..." : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-neutral-400">
          New to CyberQuest?{" "}
          <Link href="/register" className="text-white hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-cyber-grid flex flex-col items-center justify-center p-4">
      <Link
        href="/"
        className="mb-6 text-sm font-medium text-neutral-400 hover:text-white transition-colors"
      >
        &larr; Back to CyberQuest Home
      </Link>
      <React.Suspense fallback={<div className="text-sm text-neutral-400">Loading...</div>}>
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
