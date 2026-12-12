import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrivateRepositoryFilter({ repositories, active, onChange }: {
  repositories: { private: boolean }[];
  active: boolean;
  onChange: (active: boolean) => void;
}) {
  const privateCount = repositories.filter((repo) => repo.private).length;
  return (
    <div role="group" aria-label="Repository visibility" className="inline-flex items-center gap-1 rounded-lg border p-1">
      <Button size="sm" className="h-7 px-2 text-xs" variant={active ? "ghost" : "secondary"}
        aria-pressed={!active} onClick={() => onChange(false)}>
        All ({repositories.length})
      </Button>
      <Button size="sm" className="h-7 px-2 text-xs" variant={active ? "secondary" : "ghost"}
        aria-pressed={active} onClick={() => onChange(true)}>
        <Lock className="size-3" /> Private ({privateCount})
      </Button>
    </div>
  );
}
