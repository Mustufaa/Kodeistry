"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShieldUser } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { EmailLoginForm } from "@/components/auth/email-login-form";
import { getCurrentUser } from "@/lib/api/auth";
import { adminPath, adminTab } from "@/lib/admin-navigation";

function AdminLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const destination = adminPath(adminTab(params.get("tab")));
  const session = useQuery({
    queryKey: ["platform-login-session"], queryFn: getCurrentUser,
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const authorized = session.isSuccess && session.data.is_superadmin;
  useEffect(() => {
    if (authorized) router.replace(destination);
  }, [authorized, destination, router]);

  return (
    <AuthShell title="Superadmin sign in">
      {session.isLoading || authorized ? <p role="status" className="text-center text-sm">Checking access…</p> : <>
        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm text-muted-foreground">
          <ShieldUser className="size-5 shrink-0 text-primary" />
          <p>Use your platform administrator email and password.</p>
        </div>
        <EmailLoginForm adminOnly returnTo={destination} />
        <Link className="block text-center text-sm text-muted-foreground hover:underline" href="/login">Go to regular sign in</Link>
      </>}
    </AuthShell>
  );
}

export default function AdminLoginPage() {
  return <Suspense><AdminLogin /></Suspense>;
}
