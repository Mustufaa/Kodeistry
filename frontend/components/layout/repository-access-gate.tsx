"use client";

import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCurrentTenant } from "@/hooks/use-current-tenant";
import { apiRequest } from "@/lib/api/client";
import { repositoryAccessChange, type RepositoryAccess } from "@/lib/repository-access";
import { Button } from "@/components/ui/button";

export function RepositoryAccessGate({ children }: { children: React.ReactNode }) {
  const { tenantId } = useCurrentTenant();
  const pathname = usePathname();
  const client = useQueryClient();
  const previous = useRef<{ tenant: number; access: RepositoryAccess } | null>(null);
  const access = useQuery({
    queryKey: ["repository-access", tenantId],
    enabled: !!tenantId,
    staleTime: 0,
    refetchInterval: 15000,
    refetchOnWindowFocus: "always",
    retry: false,
    queryFn: async () => {
      const next = await apiRequest<RepositoryAccess>("/tenants/" + tenantId + "/access");
      const change = previous.current && previous.current.tenant === tenantId
        ? repositoryAccessChange(previous.current.access, next)
        : "unchanged";
      if (change === "reset") {
        // Clear cached data and mounted component state on revocation or role change.
        await client.cancelQueries({ predicate: (query) => query.queryKey[0] !== "repository-access" });
        client.clear();
        window.location.replace("/dashboard");
        return new Promise<RepositoryAccess>(() => {});
      }
      previous.current = { tenant: tenantId!, access: next };
      if (change === "added") {
        // A sync can add repositories while the user is looking at the list.
        void client.invalidateQueries({ predicate: (query) =>
          query.queryKey[1] === tenantId && query.queryKey[0] !== "repository-access"
        });
      }
      return next;
    },
  });
  const { refetch } = access;
  useEffect(() => {
    const refresh = () => { void refetch(); };
    window.addEventListener("kodeistry-permissions-refresh", refresh);
    return () => window.removeEventListener("kodeistry-permissions-refresh", refresh);
  }, [refetch]);

  if (access.isError) return <div role="alert" className="rounded-xl border p-6">Unable to check repository access. <Button variant="outline" onClick={() => void access.refetch()}>Retry</Button></div>;
  if (!access.data) return <p role="status">Checking repository access...</p>;
  if (access.data.role === "MEMBER") {
    const restricted = pathname === "/team" || pathname.startsWith("/team/") ||
      (pathname.startsWith("/settings/") && !["/settings/profile", "/settings/security", "/settings/appearance", "/settings/assistant"].includes(pathname));
    if (restricted) return <p role="alert" className="rounded-xl border p-6">Only owners and admins can access this page.</p>;
    const dataPage = ["/dashboard", "/repositories", "/reviews", "/findings", "/analytics", "/reports"].some((route) => pathname === route || pathname.startsWith(route + "/"));
    if (dataPage && access.data.repository_ids.length === 0) return <p role="status" className="rounded-xl border bg-card p-8 text-center">No repositories assigned yet. Contact your admin.</p>;
    const repositoryMatch = pathname.match(/^\/repositories\/(\d+)/);
    if (repositoryMatch && !access.data.repository_ids.includes(Number(repositoryMatch[1]))) return <p role="alert" className="rounded-xl border p-6">Repository not found or access revoked.</p>;
  }
  return children;
}
