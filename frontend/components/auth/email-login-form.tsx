"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";

export function EmailLoginForm({ returnTo = "/onboarding", adminOnly = false }: {
  returnTo?: string;
  adminOnly?: boolean;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  async function handleEmailLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNeedsVerification(false);
    setSubmitting(true);

    try {
      const session = await login({ email: email.trim(), password }, adminOnly);
      await client.cancelQueries();
      client.clear();
      if (adminOnly) {
        window.location.replace(returnTo);
        return;
      }
      router.replace(session.is_superadmin && returnTo !== "/invite" ? "/superadmin" : returnTo);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
      setNeedsVerification(!adminOnly && err instanceof ApiError && err.status === 403 && err.message.includes("verify your email"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleEmailLogin} className="space-y-2">
      <div className="space-y-1">
        <label htmlFor="login-email" className="text-sm font-medium">Email</label>
        <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required />
      </div>
      <div className="space-y-1">
        <label htmlFor="login-password" className="text-sm font-medium">Password</label>
        <div className="relative">
          <Input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" minLength={8} maxLength={64} className="pr-10" required />
          <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div className="text-right">
        <Link href="/forgot-password" className="text-sm text-muted-foreground hover:text-foreground hover:underline">Forgot password?</Link>
      </div>
      {formError && (
        <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-500 dark:text-red-300">
          <p>{formError}</p>
          {needsVerification && <Link href={"/verify-email?email=" + encodeURIComponent(email.trim())} className="mt-2 inline-block underline underline-offset-4">Check email verification</Link>}
        </div>
      )}
      <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Signing in..." : adminOnly ? "Sign in as superadmin" : "Sign in with email"}</Button>
    </form>
  );
}
