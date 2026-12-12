"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, Play, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { DashboardRepository } from "@/lib/api/dashboard";
import { runReviews } from "@/lib/api/reviews";
import { changeReviewMode, toggleReview, type ReviewDraft } from "@/lib/review-selection";

export function RunReview({ tenantId, repositories }: { tenantId: number; repositories: DashboardRepository[] }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<ReviewDraft>({ mode: "single", ids: [] });
  const all = draft.mode === "all";
  const visible = repositories.filter(repo => repo.full_name.toLowerCase().includes(search.trim().toLowerCase()));
  const count = all ? repositories.length : draft.ids.length;
  const stale = draft.ids.some(id => !repositories.some(repo => repo.id === id));
  const run = useMutation({
    mutationFn: (selection: ReviewDraft) => runReviews(tenantId, selection),
    onSuccess: (runs) => {
      setOpen(false);
      toast.success(`Review requested for ${runs.length} ${runs.length === 1 ? "repository" : "repositories"}`);
      for (const key of ["dashboard", "reviews", "analytics"]) {
        client.invalidateQueries({ queryKey: [key, tenantId] });
      }
    },
  });

  return <>
    <Button disabled={run.isPending} onClick={() => {
      setSearch("");
      setDraft({ mode: "single", ids: repositories.length === 1 ? [repositories[0].id] : [] });
      run.reset();
      setOpen(true);
    }}><Play className="size-4" />Run review</Button>
    {open && <Modal title="Run code review" onClose={() => setOpen(false)}>
      <p className="text-sm leading-5 text-muted-foreground">Review the latest code on each default branch. No pull request is needed. Your automatic review settings stay the same.</p>
      {repositories.length === 0 ? <Button asChild className="mt-5"><Link href="/settings/integrations/github">Connect a repository</Link></Button> :
        <form className="mt-5 space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (count && !stale && !run.isPending) run.mutate(draft);
        }}>
          <fieldset disabled={run.isPending} className="space-y-3">
            <legend className="sr-only">Repositories to review</legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {(["single", "selected", "all"] as const).map(mode =>
                <button key={mode} type="button" aria-pressed={mode === draft.mode}
                  onClick={() => { setDraft(changeReviewMode(draft, mode)); setSearch(""); }}
                  className="rounded-lg py-2 text-sm font-medium capitalize text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm">
                  {mode === "single" ? "Single" : mode === "selected" ? "Selected" : "All"}
                </button>)}
            </div>
            {all ? <p className="rounded-lg border bg-muted/30 p-3 text-sm">All {count} connected {count === 1 ? "repository" : "repositories"}, including private repositories.</p> : <>
              <div className="relative">
                <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
                <Input aria-label="Search repositories" className="pl-9" placeholder="Search repositories" value={search} onChange={event => setSearch(event.target.value)} />
              </div>
              <div className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                {visible.map(repo => <label key={repo.id} className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm hover:bg-muted has-checked:bg-primary/5">
                  <input type={draft.mode === "single" ? "radio" : "checkbox"} name="repository"
                    className="size-4 shrink-0 accent-primary" checked={draft.ids.includes(repo.id)}
                    onChange={() => setDraft(current => toggleReview(current, repo.id))} />
                  <span className="min-w-0 break-all">{repo.full_name}</span>
                  {repo.private && <Lock aria-label="Private" className="ml-auto size-3.5 shrink-0 text-muted-foreground" />}
                </label>)}
                {!visible.length && <p className="p-4 text-sm text-muted-foreground">No matching repositories.</p>}
              </div>
            </>}
          </fieldset>
          <p className="text-xs leading-5 text-muted-foreground">AI reviews up to 120 source files per repository, 60 KB per file and 360 KB total. Large reviews may be partial. Results appear in Reviews.</p>
          {(run.isError || stale) && <p role="alert" className="text-sm text-red-500">{stale ? "Repository access changed. Reopen this dialog to refresh your selection." : run.error?.message}</p>}
          <div className="flex items-center justify-between gap-2 border-t pt-4">
            <span className="text-sm text-muted-foreground" aria-live="polite">{count} selected</span>
            <Button type="submit" disabled={!count || stale || run.isPending}>
              {run.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {run.isPending ? "Starting…" : "Run now"}
            </Button>
          </div>
        </form>}
    </Modal>}
  </>;
}
