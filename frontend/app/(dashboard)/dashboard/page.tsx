"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, FolderGit2, GitPullRequest, Lock, Plus, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Line, LineChart } from "recharts";

import { EmptyState } from "@/components/dashboard/empty-state";
import { RunReview } from "@/components/dashboard/run-review";
import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import { PrivateRepositoryFilter } from "@/components/dashboard/repository-visibility";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { TableSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurrentTenant } from "@/hooks/use-current-tenant";
import { getAnalytics } from "@/lib/api/analytics";
import { getDashboardSummary } from "@/lib/api/dashboard";
import { formatDate, shortSha } from "@/lib/format";

const severityColors: Record<string, string> = { critical: "#ef4444", high: "#f97316", medium: "#eab308", low: "#3b82f6", info: "#71717a" };

export default function DashboardPage() {
  const { tenantId, canManage, user } = useCurrentTenant();
  const dashboard = useQuery({ queryKey: ["dashboard", tenantId], queryFn: () => getDashboardSummary(tenantId!), enabled: !!tenantId, refetchInterval: query => query.state.data?.active_manual_reviews ? 4000 : false });
  const analytics = useQuery({ queryKey: ["analytics", tenantId, "overview"], refetchInterval: dashboard.data?.active_manual_reviews ? 5000 : false, queryFn: () => getAnalytics(tenantId!, { timeframe: "30d" }), enabled: !!tenantId });
  const data = dashboard.data; const insight = analytics.data;
  const client = useQueryClient();
  const previous = useRef(0);
  useEffect(() => {
    const active = data?.active_manual_reviews ?? 0;
    if (previous.current > 0 && active === 0 && tenantId) {
      for (const key of ["analytics", "findings", "reviews"]) {
        client.invalidateQueries({ queryKey: [key, tenantId] });
      }
    }
    previous.current = active;
  }, [client, data?.active_manual_reviews, tenantId]);
  const [privateOnly, setPrivateOnly] = useState(false);
  const connected = data?.repositories ?? [];
  const visible = privateOnly ? connected.filter((repo) => repo.private) : connected;
  const metrics = [["Repositories", data?.repositories_count, "connected", dashboard], ["Reviews", data?.reviews_count, "completed and in progress", dashboard], ["Open Findings", insight?.summary.open, "detected in the last 30 days", analytics], ["Critical Issues", insight?.summary.critical, "detected in the last 30 days", analytics]] as const;
  return <div className="space-y-6">
    <DashboardGreeting user={user} actions={canManage ? <>
      {tenantId && data && <RunReview key={tenantId} tenantId={tenantId} repositories={connected} />}
      <Button asChild variant="outline"><Link href="/repositories"><SlidersHorizontal className="size-4" />Review settings</Link></Button><Button asChild variant={connected.length ? "outline" : "default"}><Link href="/settings/integrations/github">{data?.repositories_count ? <><FolderGit2 className="size-4" />Connected</> : <><Plus className="size-4" />Connect Repository</>}</Link></Button></> : undefined} />
    {data?.active_manual_reviews ? <Link href="/reviews" className="flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium">
      <span role="status">{data.active_manual_reviews} {data.active_manual_reviews === 1 ? "repository review" : "repository reviews"} in progress</span>
      <span className="inline-flex items-center gap-2 text-primary">View runs <ArrowRight className="size-4" /></span>
    </Link> : null}
    {dashboard.isError || analytics.isError ? <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/[0.06] p-4 text-sm">Some overview data could not be loaded. <button className="ml-2 font-medium text-primary" onClick={() => { dashboard.refetch(); analytics.refetch(); }}>Try again</button></div> : null}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, detail, query]) => <Card key={label}><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">{label}</p>{query.isLoading ? <div className="mt-3 h-8 w-14 animate-pulse rounded bg-muted" /> : <p className={`mt-2 text-[28px] font-semibold tracking-tight ${label === "Critical Issues" && value ? "text-red-600 dark:text-red-400" : ""}`}>{query.isError ? "?" : value ?? 0}</p>}<p className="mt-2 text-xs text-muted-foreground">{detail}</p></CardContent></Card>)}</section>
    <Card><CardHeader className="flex-row items-center justify-between border-b px-5 py-4"><div><CardTitle>Findings Over Time</CardTitle><p className="mt-1 text-xs text-muted-foreground">Issues detected across code reviews.</p></div><Button asChild size="sm" variant="ghost"><Link href="/analytics">View analytics <ArrowRight className="size-4" /></Link></Button></CardHeader><CardContent className="h-[300px] p-5">{analytics.isLoading ? <TableSkeleton rows={5} /> : <ResponsiveContainer width="100%" height="100%"><LineChart data={insight?.trend ?? []} margin={{ left: -18, right: 12 }}><CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" /><XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} minTickGap={28} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} /><Line dataKey="total" name="Findings" type="monotone" stroke="#8b78ff" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer>}</CardContent></Card>
    <div className="grid gap-5 xl:grid-cols-[1.5fr_0.8fr]">
      <Card><CardHeader className="flex-row items-center justify-between border-b px-5 py-4"><div><CardTitle>Recent Reviews</CardTitle><p className="mt-1 text-xs text-muted-foreground">Latest repository and pull request reviews.</p></div><Link href="/reviews" className="text-xs font-medium text-primary">View all</Link></CardHeader><CardContent className="p-0">{dashboard.isLoading ? <div className="p-5"><TableSkeleton rows={5} /></div> : dashboard.isError ? <p className="p-8 text-center text-sm text-muted-foreground">Could not load recent reviews.</p> : data?.recent_reviews.length ? <div className="divide-y">{data.recent_reviews.slice(0, 6).map((review) => { const repo = data.repositories.find((item) => item.id === review.repository_id); return <Link key={review.id} href={`/reviews/${review.id}`} className="group flex items-center gap-4 px-5 py-4 hover:bg-accent/50"><GitPullRequest className="size-4 shrink-0 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{repo?.full_name ?? `Repository ${review.repository_id}`} <span className="font-mono text-xs text-muted-foreground">{review.pull_request_number ? `#${review.pull_request_number}` : "Manual"}</span></p><p className="mt-1 font-mono text-[11px] text-muted-foreground">{shortSha(review.commit_sha)} · {formatDate(review.created_at)}</p></div><span className="text-xs text-muted-foreground">{review.findings_count} findings</span><StatusBadge value={review.status} /></Link>; })}</div> : <div className="p-5"><EmptyState icon={GitPullRequest} title="No reviews yet" description="Run a repository review or open a pull request to get started." /></div>}</CardContent></Card>
      <Card><CardHeader className="border-b px-5 py-4"><CardTitle>Finding Severity</CardTitle></CardHeader><CardContent className="p-5">{insight?.summary.findings ? <><div className="h-44"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={insight.severity} dataKey="count" nameKey="name" innerRadius={48} outerRadius={70}>{insight.severity.map((item) => <Cell key={item.name} fill={severityColors[item.name]} />)}</Pie><Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} /></PieChart></ResponsiveContainer></div><div className="grid grid-cols-2 gap-x-5 gap-y-2">{insight.severity.map((item) => <div key={item.name} className="flex justify-between text-xs"><span className="capitalize text-muted-foreground">{item.name}</span><strong>{item.count}</strong></div>)}</div></> : <p className="py-20 text-center text-sm text-muted-foreground">No findings in the last 30 days.</p>}</CardContent></Card>
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.5fr_0.8fr]">
      <Card><CardHeader className="flex-row items-center justify-between border-b px-5 py-4"><CardTitle>Critical Findings</CardTitle><Link href="/findings" className="text-xs font-medium text-primary">View all</Link></CardHeader><CardContent className="p-0">{insight?.critical_findings.length ? <div className="divide-y">{insight.critical_findings.slice(0, 5).map((finding) => <Link key={finding.id} href={`/reviews/${finding.review_id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-accent/50"><AlertTriangle className="size-4 shrink-0 text-red-600 dark:text-red-400" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{finding.message}</p><p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{finding.repository_name} · {finding.filename}:{finding.line}</p></div><StatusBadge value={finding.status} /></Link>)}</div> : <p className="p-8 text-center text-sm text-muted-foreground">No critical findings in the last 30 days.</p>}</CardContent></Card>
      <Card className="min-w-0">
        <CardHeader className="flex-row items-center justify-between gap-2 border-b px-5 py-4">
          <CardTitle>Connected Repositories</CardTitle>
          <Link href="/repositories" className="shrink-0 text-xs font-medium text-primary">View all</Link>
        </CardHeader>
        <CardContent className="p-2">
          {dashboard.isLoading ? <TableSkeleton rows={4} /> : dashboard.isError ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Could not load connected repositories.</p>
          ) : connected.length ? (
            <>
              <div className="px-2 py-1">
                <PrivateRepositoryFilter repositories={connected} active={privateOnly} onChange={setPrivateOnly} />
              </div>
              <div className="max-h-60 overflow-y-auto">
                {visible.map((repo) => (
                  <Link key={repo.id} href={`/repositories/${repo.id}`} className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-accent">
                    {repo.private ? <Lock aria-label="Private" className="size-4 shrink-0 text-muted-foreground" /> : <FolderGit2 className="size-4 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1 truncate text-sm">{repo.full_name}</span>
                    <span className="text-xs text-muted-foreground">{repo.findings_count}</span>
                  </Link>
                ))}
                {!visible.length && <p className="p-6 text-center text-sm text-muted-foreground">No private repositories connected.</p>}
              </div>
            </>
          ) : (
            <div className="p-6 text-center"><ShieldAlert className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-sm text-muted-foreground">No repositories connected.</p></div>
          )}
        </CardContent>
      </Card>
    </div>
  </div>;
}
