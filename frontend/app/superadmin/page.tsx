"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { adminPath, adminTab } from "@/lib/admin-navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, FolderGit2, GitPullRequest, History, LayoutGrid, LogOut, RefreshCw, ShieldUser, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TableSkeleton } from "@/components/dashboard/skeletons";
import { getCurrentUser, logout } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { getOverview, type Overview } from "@/lib/api/superadmin";
import { AdminDirectory } from "./admin-directory";

const sections = [
  ["overview", "Overview", LayoutGrid], ["users", "Users", Users],
  ["workspaces", "Workspaces", Building2], ["events", "Audit log", History],
] as const;

export default function SuperadminPage() {
  return <Suspense><AdminSession /></Suspense>;
}

function AdminSession() {
  const router = useRouter();
  const client = useQueryClient();
  const params = useSearchParams();
  const tab = adminTab(params.get("tab"));
  const session = useQuery({
    queryKey: ["platform-session"], queryFn: getCurrentUser,
    retry: false, gcTime: 0, refetchInterval: 30000, refetchOnWindowFocus: "always",
  });
  const signedOut = session.error instanceof ApiError && session.error.status === 401;
  useEffect(() => {
    const check = () => { void client.invalidateQueries({ queryKey: ["platform-session"] }); };
    window.addEventListener("kodeistry-admin-session-check", check);
    return () => window.removeEventListener("kodeistry-admin-session-check", check);
  }, [client]);
  useEffect(() => {
    if (signedOut) {
      client.removeQueries({ queryKey: ["platform"] });
      router.replace(adminPath(tab, true));
    }
  }, [signedOut, router, client, tab]);

  if (session.isLoading || signedOut) return <p role="status" className="p-12 text-center text-sm">Checking platform access…</p>;
  if (session.isError || !session.data?.is_superadmin) {
    const unavailable = session.isError && !(session.error instanceof ApiError && session.error.status === 403);
    return (
      <main className="grid min-h-screen place-items-center p-5">
        <Card className="w-full max-w-md space-y-5 p-8">
          <BrandLogo />
          <ShieldUser className="size-8 text-primary" />
          <h1 className="text-xl font-semibold">{unavailable ? "Unable to check access" : "Platform access required"}</h1>
          <p className="text-sm text-muted-foreground">{unavailable ? "The server could not verify your session." : "Sign in with an authorized platform administrator account to open this page."}</p>
          {unavailable ? <Button onClick={() => session.refetch()}>Retry</Button> :
            <div className="flex flex-wrap gap-2">
              <Button asChild><Link href={adminPath(tab, true)}>Sign in as superadmin</Link></Button>
              <Button variant="outline" asChild><Link href="/dashboard">Back to dashboard</Link></Button>
            </div>}
        </Card>
      </main>
    );
  }
  return <Panel key={session.data.id} actor={session.data.full_name} tab={tab} />;
}

function Panel({ actor, tab }: { actor: string; tab: typeof sections[number][0] }) {
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const client = useQueryClient();
  async function signOut() {
    setLeaving(true);
    setLogoutError(false);
    try {
      await logout();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        setLeaving(false);
        setLogoutError(true);
        return;
      }
    }
    await client.cancelQueries();
    client.clear();
    window.location.replace("/superadmin/login");
  }

  const summary = useQuery({ enabled: tab === "overview", queryKey: ["platform", "overview"], queryFn: getOverview, retry: false, gcTime: 0, refetchInterval: 60000 });
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <BrandLogo />
            <span className="hidden items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:flex">
              <ShieldUser className="size-4" /> Superadmin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:block">{actor}</span>
            <ThemeToggle />
            <Button aria-label="Dashboard" size="sm" variant="outline" asChild><Link href="/dashboard"><ArrowLeft className="size-4" /><span className="hidden sm:inline">Dashboard</span></Link></Button>
            <Button size="sm" variant="outline" disabled={leaving} onClick={signOut}>
              <LogOut className="size-4" />{leaving ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-8">
        {logoutError && <p role="alert" className="text-sm text-destructive">Sign out failed. Check your connection and try again.</p>}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-primary">Superadmin</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Platform management</h1>
          </div>
          <Button variant="outline" size="sm" aria-label="Refresh data" onClick={() => client.invalidateQueries({ queryKey: ["platform"] })}>
            <RefreshCw className={summary.isFetching ? "size-4 animate-spin" : "size-4"} /><span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
        <nav aria-label="Platform management" className="flex gap-1 overflow-x-auto border-b">
          {sections.map(([key, title, Icon]) => (
            <Link key={key} aria-current={tab === key ? "page" : undefined} href={adminPath(key)} scroll={false}
              className={"flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium " +
                (tab === key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
              <Icon className="size-4" />{title}
            </Link>
          ))}
        </nav>
        {tab !== "overview" ? <AdminDirectory key={tab} section={tab} /> :
          summary.isError ? <Card role="alert" className="p-5 text-sm">{summary.error.message} <button className="underline" onClick={() => summary.refetch()}>Retry</button></Card> :
          !summary.data ? <TableSkeleton rows={5} /> :
          <OverviewPanel data={summary.data} />}
      </main>
    </div>
  );
}

function OverviewPanel({ data }: { data: Overview }) {
  const { totals, reviews, usage, configuration } = data;
  const counts = [
    ["Users", totals.users, totals.suspended + " suspended", Users],
    ["Workspaces", totals.workspaces, totals.paused + " with reviews paused", Building2],
    ["Connected repositories", totals.repositories, totals.private + " private", FolderGit2],
    ["Code reviews", reviews.total, "Last 30 days", GitPullRequest],
  ] as const;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counts.map(([title, value, detail, Icon]) => (
          <Card key={title} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">{title}<Icon className="size-4 text-primary" /></div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{detail}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold">Review outcomes <span className="ml-1 text-xs font-normal text-muted-foreground">Last 30 days</span></h2>
          {([["Completed", reviews.completed, "bg-emerald-500"], ["Failed", reviews.failed, "bg-red-500"],
            ["Partial", reviews.partial, "bg-amber-500"], ["In progress", reviews.active, "bg-violet-500"]] as const).map(([title, count, color]) => (
            <div key={title} className="space-y-2">
              <p className="flex justify-between text-sm"><span>{title}</span><span className="tabular-nums">{count}</span></p>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={"h-full rounded-full " + color} style={{ width: (count * 100 / (reviews.total || 1)) + "%" }} /></div>
            </div>
          ))}
          <p className="border-t pt-4 text-sm text-muted-foreground">{reviews.findings} findings reported</p>
        </Card>
        <Card className="space-y-5 p-6">
          <h2 className="font-semibold">System configuration</h2>
          <dl className="divide-y text-sm">
            {[["GitHub App", configuration.github_app], ["Review model", configuration.review_model],
              ["Fallback model", configuration.fallback_model], ["Session duration", configuration.session_minutes + " min"]].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted-foreground">{label}</dt><dd className="break-all font-mono text-xs">{value || "Unset"}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <h2 className="px-6 pt-5 font-semibold">AI usage for code reviews <span className="ml-1 text-xs font-normal text-muted-foreground">Last 30 days</span></h2>
        {usage.length ? <div className="mt-4 overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["Model", "Reviews", "Reported tokens", "Estimated cost", "Reviews with pricing"].map(label => <th key={label} className="px-6 py-3">{label}</th>)}</tr></thead>
            <tbody className="divide-y">{usage.map(row => <tr key={row.model}>
              <td className="px-6 py-4 font-mono text-xs">{row.model}</td><td className="px-6">{row.reviews}</td>
              <td className="px-6">{row.tokens?.toLocaleString() ?? "Unavailable"}</td>
              <td className="px-6">{row.cost === null ? "Unavailable" : "$" + row.cost.toFixed(4)}</td><td className="px-6">{row.priced} of {row.reviews}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="px-6 pt-4 text-sm text-muted-foreground">No model usage recorded for this period.</p>}
        <p className="p-6 text-xs text-muted-foreground">Totals include recorded code review responses only. Estimates use configured rates or provider costs where available.</p>
      </Card>
    </>
  );
}
