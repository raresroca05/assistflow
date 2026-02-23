"use client";

import { PanelLeftOpen, PanelLeftClose } from "lucide-react";

interface TopbarProps {
  title?: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function Topbar({ title, sidebarOpen, onToggleSidebar }: TopbarProps) {
  return (
    <header className="flex h-14 items-center gap-3 border-b border-border px-4">
      <button
        onClick={onToggleSidebar}
        className="rounded-md p-1.5 hover:bg-muted"
        aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
      >
        {sidebarOpen ? (
          <PanelLeftClose className="h-5 w-5" />
        ) : (
          <PanelLeftOpen className="h-5 w-5" />
        )}
      </button>

      {title && (
        <h1 className="truncate text-sm font-medium">{title}</h1>
      )}
    </header>
  );
}
