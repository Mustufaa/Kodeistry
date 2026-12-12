import { apiRequest } from "./client";

export interface Overview {
  totals: { users: number; suspended: number; workspaces: number; paused: number; repositories: number; private: number };
  reviews: { total: number; completed: number; partial: number; active: number; failed: number; findings: number };
  usage: { model: string; reviews: number; priced: number; tokens: number | null; cost: number | null }[];
  configuration: { review_model: string; fallback_model: string; github_app: string; session_minutes: number };
}

export interface PlatformUser {
  id: number; full_name: string; email: string; github_login: string | null; created_at: string;
  is_verified: boolean; is_suspended: boolean; protected: boolean; workspaces: number;
}

export interface Workspace {
  id: number; name: string; slug: string; workspace_type: string; created_at: string;
  reviews_paused: boolean; members: number; repositories: number;
}

export interface AdminEvent {
  id: number; actor_id: number; actor: string | null; action: string; target_id: number; created_at: string;
}

export type Change = { type: "user"; item: PlatformUser } | { type: "workspace"; item: Workspace };
export type Directory = { users: PlatformUser; workspaces: Workspace; events: AdminEvent };

export function getOverview() {
  return apiRequest<Overview>("/superadmin/overview");
}

export function getDirectory<T extends keyof Directory>(section: T, page: number, search: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (section !== "events" && search.trim()) params.set("q", search.trim());
  return apiRequest<{ total: number; items: Directory[T][] }>(`/superadmin/${section}?${params}`);
}

export async function applyChange(change: Change) {
  if (change.type === "user") {
    return apiRequest(`/superadmin/users/${change.item.id}/suspension`, {
      method: "PUT", body: JSON.stringify({ suspended: !change.item.is_suspended }),
    });
  }
  return apiRequest(`/superadmin/workspaces/${change.item.id}/reviews`, {
    method: "PUT", body: JSON.stringify({ paused: !change.item.reviews_paused }),
  });
}
