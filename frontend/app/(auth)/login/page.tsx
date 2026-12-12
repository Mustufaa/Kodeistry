"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { EmailLoginForm } from "@/components/auth/email-login-form";

import { AuthShell } from "@/components/auth/auth-shell";
import { GitHubMark } from "@/components/icons/github-mark";
import { Button } from "@/components/ui/button";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

function LoginContent() {
  const params = useSearchParams();
  const error = params.get("github_error");
  const returnTo = params.get("return_to") === "/invite" ? "/invite" : "/onboarding";
  return (
    <AuthShell title="Welcome back">
      {returnTo === "/invite" ? <p className="text-center text-xs text-muted-foreground">Sign in with the account that received your team invitation.</p> : null}

      <Button
        className="w-full"
        onClick={() => window.location.assign(API_BASE + "/auth/github" + (returnTo === "/invite" ? "?return_to=/invite" : ""))}
      >
        <GitHubMark className="mr-2 h-5 w-5" />
        Continue with GitHub
      </Button>

      {error && <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-500 dark:text-red-300">{error}</p>}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="h-px flex-1 bg-border" /> OR <div className="h-px flex-1 bg-border" />
      </div>

      <EmailLoginForm returnTo={returnTo} />
      <p className="text-center text-xs leading-4 text-muted-foreground">
        By continuing, you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-foreground">Terms &amp; Conditions</Link>
        {" "}and{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">Privacy Policy</Link>.
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href={returnTo === "/invite" ? "/invite" : "/register"} className="font-medium text-foreground hover:underline hover:underline-offset-4">
          Register
        </Link>
      </p>
      {returnTo !== "/invite" && (
        <Link href="/superadmin/login" className="block text-center text-xs text-muted-foreground hover:underline">Superadmin sign in</Link>
      )}
    </AuthShell>
  );
}

export default function LoginPage() {
  return <Suspense><LoginContent /></Suspense>;
}
