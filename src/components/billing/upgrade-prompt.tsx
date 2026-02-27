import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function UpgradePrompt({ message }: { message: string }) {
  return (
    <div className="rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
      <p className="text-foreground">{message}</p>
      <Link
        href="/settings/billing"
        className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        Upgrade your plan
        <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
