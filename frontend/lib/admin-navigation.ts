export const adminTabs = ["overview", "users", "workspaces", "events"] as const;

export function adminTab(value: string | null) {
  return adminTabs.find(tab => tab === value) ?? "overview";
}

export function adminPath(tab: typeof adminTabs[number], login = false) {
  const base = login ? "/superadmin/login" : "/superadmin";
  return tab === "overview" ? base : `${base}?tab=${tab}`;
}
