export type RepositoryAccess = {
  role: "OWNER" | "ADMIN" | "MEMBER";
  repository_ids: number[];
};

export function repositoryAccessChange(previous: RepositoryAccess, next: RepositoryAccess) {
  if (previous.role !== next.role) return "reset";
  const ids = new Set(next.repository_ids);
  if (previous.repository_ids.some((id) => !ids.has(id))) return "reset";
  return ids.size > previous.repository_ids.length ? "added" : "unchanged";
}
