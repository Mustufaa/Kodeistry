"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FolderGit2, GitBranch, Globe, Lock, RefreshCw, Search } from "lucide-react";

import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";
import { PrivateRepositoryFilter } from "@/components/dashboard/repository-visibility";
import { TableSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCurrentTenant } from "@/hooks/use-current-tenant";
import { syncGithubInstallation } from "@/lib/api/github";
import { getRepositories, getReviewSelection, saveReviewSelection } from "@/lib/api/repositories";
import { changeReviewMode, savedReviews, toggleReview, type ReviewDraft, type ReviewSelection } from "@/lib/review-selection";

const reviewModes = [
  ["all", "All repositories"],
  ["single", "Single repository"],
  ["selected", "Selected repositories"],
] as const;

export default function RepositoriesPage() {
  const { tenantId, canManage } = useCurrentTenant();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [privateOnly, setPrivateOnly] = useState(false);
  const [message, setMessage] = useState("");
  const repositories = useQuery({ queryKey: ["repositories", tenantId], queryFn: () => getRepositories(tenantId!), enabled: !!tenantId });
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const reviewKey = ["review-selection", tenantId];
  const selection = useQuery({
    queryKey: reviewKey,
    queryFn: () => getReviewSelection(tenantId!),
    enabled: !!tenantId && canManage,
  });
  const save = useMutation({
    mutationFn: (value: ReviewSelection) => saveReviewSelection(tenantId!, value),
    onSuccess: async (value) => {
      await queryClient.cancelQueries({ queryKey: reviewKey });
      queryClient.setQueryData(reviewKey, value);
      setDraft(null);
      setMessage("Automatic review settings saved for future pull request events.");
    },
    onError: (error) => setMessage(error.message || "Could not save review settings."),
  });
  const editReviews = (next: ReviewDraft | null) => {
    setDraft(next);
    setMessage("");
  };
  const reviews = canManage && selection.data ? draft ?? savedReviews(selection.data) : null;
  const selectedIds = new Set(reviews?.ids);
  const chosen = (repositories.data ?? []).filter((repo) => selectedIds.has(repo.id));
  const missing = selectedIds.size - chosen.length;
  const sync = useMutation({
    mutationFn: () => syncGithubInstallation(tenantId!),
    onSuccess: async (summary) => {
      setMessage(`${summary.total} repositories synchronized.`);
      await queryClient.invalidateQueries({ queryKey: ["repositories", tenantId] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard", tenantId] });
    },
    onError: () => setMessage("We couldn't synchronize repositories. Try again in a moment."),
  });
  const filtered = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return (repositories.data ?? []).filter((repo) =>
      (!privateOnly || repo.private) &&
      `${repo.full_name} ${repo.default_branch} ${repo.language ?? ""} ${repo.private ? "private" : "public"}`.toLowerCase().includes(normalized)
    );
  }, [repositories.data, search, privateOnly]);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Source control"
        title="Repositories"
        description={canManage ? "Repositories available through your Kodeistry GitHub App installation." : "Repositories assigned to you. Your access is read-only."}
        actions={canManage ? <Button variant="outline" onClick={() => sync.mutate()} disabled={!tenantId || sync.isPending}><RefreshCw className={`size-4 ${sync.isPending ? "animate-spin" : ""}`} />{sync.isPending ? "Syncing" : "Sync repositories"}</Button> : undefined}
      />

      {canManage && selection.isError && (
        <p role="alert" className="text-sm">Could not load automatic review settings. <button className="underline" onClick={() => selection.refetch()}>Retry</button></p>
      )}
      {reviews && repositories.data && (
        <Card>
          <CardContent className="space-y-3 p-5">
            <div>
              <h2 className="font-semibold">Automatic PR reviews</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose which repositories Kodeistry reviews when a pull request opens, reopens, or receives new commits.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Automatic review scope">
              {reviewModes.map(([mode, label]) => (
                <Button key={mode} size="sm" variant={reviews.mode === mode ? "default" : "outline"}
                  aria-pressed={reviews.mode === mode} disabled={save.isPending}
                  onClick={() => editReviews(changeReviewMode(reviews, mode))}>{label}</Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex-1 basis-52 text-sm text-muted-foreground" aria-live="polite">
                {reviews.mode === "all" ? "Includes newly connected repositories." :
                  chosen.length === 0 ? "Choose a repository in the table below." :
                  chosen.length === 1 ? <span className="break-all">{chosen[0].full_name} selected</span> :
                  `${chosen.length} repositories selected across all filters.`}
              </p>
              {draft && <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => editReviews(null)}>Cancel</Button>}
              <Button size="sm" disabled={!draft || save.isPending || selection.isError || repositories.isError || (reviews.mode !== "all" && !chosen.length)}
                onClick={() => save.mutate({ select_all: reviews.mode === "all", repository_ids: chosen.map((repo) => repo.id) })}>
                {save.isPending ? "Saving..." : "Save selection"}
              </Button>
            </div>
            {missing > 0 && <p role="status" className="text-xs text-amber-600">{missing} unavailable. Saving a new selection removes unavailable repositories from it.</p>}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search repositories..." value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {repositories.data && <PrivateRepositoryFilter repositories={repositories.data} active={privateOnly} onChange={setPrivateOnly} />}
        <p className="text-xs text-muted-foreground sm:ml-auto">{filtered.length} {filtered.length === 1 ? "repository" : "repositories"}</p>
      </div>

      {message ? <p role="status" className="rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">{message}</p> : null}
      {repositories.isError ? (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm">Couldn&apos;t load repositories. <button className="ml-2 font-medium text-violet-600 dark:text-violet-400" onClick={() => repositories.refetch()}>Try again</button></div>
      ) : null}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {repositories.isLoading ? <div className="p-5"><TableSkeleton /></div> : filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={FolderGit2}
                title={search ? "No matching repositories" : privateOnly ? "No private repositories" : "No repositories connected"}
                description={search ? "Try a different name, branch, or visibility filter." : canManage ? "Check repository access in your GitHub App settings, then sync again." : "Ask a team admin to assign repositories to you."}
                action={!search && canManage ? <Button asChild size="sm"><Link href="/settings/integrations/github">Open GitHub connection</Link></Button> : undefined}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b bg-muted/35 text-left font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr>
                    {reviews && reviews.mode !== "all" && <th className="pl-5 py-3 font-medium">Review</th>}
                    <th className="px-5 py-3 font-medium">Repository</th><th className="px-4 py-3 font-medium">Visibility</th><th className="px-4 py-3 font-medium">Default branch</th><th className="px-4 py-3 font-medium">Status</th><th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((repo) => (
                    <tr key={repo.id} className="group transition-colors hover:bg-accent/45">
                      {reviews && reviews.mode !== "all" && (
                        <td className="pl-5 text-center">
                          <input type={reviews.mode === "single" ? "radio" : "checkbox"} name="review-repository"
                            aria-label={`Review ${repo.full_name}`} checked={selectedIds.has(repo.id)}
                            className="size-4 cursor-pointer accent-violet-600" disabled={save.isPending}
                            onChange={() => editReviews(toggleReview(reviews, repo.id))} />
                        </td>
                      )}
                      <td className="px-5 py-4">
                        <Link href={`/repositories/${repo.id}`} className="flex items-center gap-3">
                          <div className="grid size-9 place-items-center rounded-lg border bg-background"><FolderGit2 className="size-4 text-violet-600 dark:text-violet-400" /></div>
                          <div className="min-w-0"><p className="font-medium">{repo.full_name}</p><p className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">{repo.description || repo.language || "GitHub repository"}</p></div>
                        </Link>
                      </td>
                      <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-xs">{repo.private ? <><Lock className="size-3.5" />Private</> : <><Globe className="size-3.5" />Public</>}</span></td>
                      <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 font-mono text-xs"><GitBranch className="size-3.5 text-muted-foreground" />{repo.default_branch}</span></td>
                      <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"><span className="size-1.5 rounded-full bg-emerald-400" />Connected</span></td>
                      <td className="px-5 py-4 text-right">{repo.html_url ? <a href={repo.html_url} target="_blank" rel="noreferrer" className="inline-flex rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`Open ${repo.full_name} on GitHub`}><ExternalLink className="size-4" /></a> : <Button asChild size="sm" variant="ghost"><Link href={`/repositories/${repo.id}`}>Open</Link></Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
