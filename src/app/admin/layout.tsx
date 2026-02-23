"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Puzzle, Users, FileText, ArrowLeft } from "lucide-react";

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/toolkits", label: "Toolkits", icon: Puzzle },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/audit-log", label: "Audit Log", icon: FileText },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden w-56 flex-shrink-0 border-r border-sidebar-border bg-sidebar-bg md:block">
        <div className="flex h-full flex-col p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Admin</h2>
            <Link
              href="/chat"
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Back to chat"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
          <nav className="mt-4 flex flex-col gap-1">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-2 rounded px-3 py-2 text-sm transition-colors",
                  pathname === href
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>

      <main className="flex flex-1 flex-col overflow-auto p-8">
        {children}
      </main>
    </div>
  );
}
