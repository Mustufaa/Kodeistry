"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { TableSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { applyChange, getDirectory, type Change, type Directory } from "@/lib/api/superadmin";
import { formatDate } from "@/lib/format";

const headings = {
  users: ["Account", "Status", "Workspaces", "Joined", "Access"],
  workspaces: ["Workspace", "Type", "Members", "Repositories", "Code reviews"],
  events: ["Action", "Administrator", "Target", "When"],
};

function actionLabel(change: Change) {
  if (change.type === "user") return change.item.is_suspended ? "Reactivate" : "Suspend";
  return change.item.reviews_paused ? "Resume reviews" : "Pause reviews";
}

export function AdminDirectory({ section }: { section: keyof Directory }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<Change | null>(null);
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const rows = useQuery({
    queryKey: ["platform", section, page, query],
    queryFn: () => getDirectory(section, page, query), retry: false, gcTime: 0,
  });
  const change = useMutation({
    mutationFn: applyChange,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["platform"] });
      setMessage("Change saved and recorded in the audit log.");
      setPending(null);
    },
  });
  function requestChange(next: Change) {
    change.reset();
    setMessage("");
    setPending(next);
  }
  const total = rows.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 20));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <h2 className="font-semibold">{section === "events" ? "Administrator activity" : section === "users" ? "User accounts" : "All workspaces"}
          {rows.data && <span className="ml-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{total}</span>}
        </h2>
        {section !== "events" && (
          <form className="flex w-full gap-2 sm:w-auto" onSubmit={(event) => {
            event.preventDefault(); setQuery(search.trim()); setPage(1);
          }}>
            <Input aria-label={"Search " + section} maxLength={100} className="min-w-0 sm:w-64" value={search}
              placeholder={section === "users" ? "Name, email or GitHub login" : "Name or slug"}
              onChange={(event) => { setSearch(event.target.value); if (!event.target.value) { setQuery(""); setPage(1); } }} />
            <Button variant="outline" type="submit"><Search className="size-4" />Search</Button>
          </form>
        )}
      </div>
      {message && <p role="status" className="px-5 pb-4 text-sm text-muted-foreground">{message}</p>}
      {rows.isError ? <p role="alert" className="p-6 text-sm">{rows.error.message} <button className="underline" onClick={() => rows.refetch()}>Retry</button></p> :
        !rows.data ? <div className="p-5"><TableSkeleton rows={5} /></div> :
        rows.data.items.length === 0 ? <p className="border-t p-10 text-center text-sm text-muted-foreground">{section === "events" ? "No administrator actions recorded yet." : "No results found."}</p> :
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="border-y bg-muted/40 text-xs text-muted-foreground"><tr>{headings[section].map(title => <th className="px-5 py-3 font-medium" key={title}>{title}</th>)}</tr></thead>
            <tbody className="divide-y [&_td]:px-5 [&_td]:py-4">
              {rows.data.items.map(item => {
                if ("email" in item) {
                  const next: Change = { type: "user", item };
                  return <tr key={item.id}>
                    <td><p className="font-medium">{item.full_name} <span className="text-xs text-muted-foreground">#{item.id}</span></p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.email}{item.github_login && " · @" + item.github_login}</p></td>
                    <td><span className={item.is_suspended ? "text-destructive" : "text-muted-foreground"}>{item.is_suspended ? "Suspended" : item.is_verified ? "Verified" : "Unverified"}</span></td>
                    <td>{item.workspaces}</td><td>{formatDate(item.created_at)}</td>
                    <td>{item.protected ? <span className="text-xs font-medium text-primary">Protected</span> :
                      <Button variant="outline" size="sm" onClick={() => requestChange(next)}>{actionLabel(next)}</Button>}</td>
                  </tr>;
                }
                if ("slug" in item) {
                  const next: Change = { type: "workspace", item };
                  return <tr key={item.id}>
                    <td><p className="font-medium">{item.name}</p><p className="mt-1 text-xs text-muted-foreground">#{item.id} · {item.slug}</p></td>
                    <td>{item.workspace_type === "PERSONAL" ? "Personal" : "Organization"}</td>
                    <td>{item.members}</td><td>{item.repositories}</td>
                    <td><div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">{item.reviews_paused ? "Paused" : "Enabled"}</span>
                      <Button variant="outline" size="sm" onClick={() => requestChange(next)}>{actionLabel(next)}</Button>
                    </div></td>
                  </tr>;
                }
                return <tr key={item.id}>
                  <td className="capitalize">{item.action.replaceAll("_", " ")}</td>
                  <td>{item.actor} #{item.actor_id}</td>
                  <td>{item.action.startsWith("user_") ? "User" : "Workspace"} #{item.target_id}</td>
                  <td>{formatDate(item.created_at)}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>}
      {(pages > 1 || page > 1) && <div className="flex items-center justify-between gap-2 border-t p-4 text-xs">
        <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page} of {pages}</span>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
      {pending && <Confirm change={pending} busy={change.isPending} error={change.error?.message}
        onClose={() => setPending(null)} onConfirm={() => change.mutate(pending)} />}
    </Card>
  );
}

function Confirm({ change, busy, error, onClose, onConfirm }: {
  change: Change; busy: boolean; error?: string; onClose: () => void; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const name = change.type === "user" ? change.item.email : change.item.name;
  const warning = change.type === "user" ? !change.item.is_suspended : !change.item.reviews_paused;
  const detail = change.type === "user"
    ? warning ? "Existing sessions will end. The user will be unable to sign in until reactivated." : "The user will need to sign in again."
    : warning ? "Manual and automatic reviews will pause. Reviews already in progress can finish." : "Manual reviews will be available again. Automatic reviews will use the saved selection.";
  return (
    <dialog ref={dialog} aria-labelledby="confirm-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md space-y-4 rounded-xl border bg-card p-6 text-foreground shadow-xl backdrop:bg-black/50">
      <h2 id="confirm-title" className="text-lg font-semibold">{actionLabel(change)}?</h2>
      <p className="break-all text-sm font-medium">{name} #{change.item.id}</p>
      <p className="text-sm text-muted-foreground">{detail}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button variant={warning ? "destructive" : "default"} disabled={busy} onClick={onConfirm}>{busy ? "Saving…" : actionLabel(change)}</Button>
      </div>
    </dialog>
  );
}
