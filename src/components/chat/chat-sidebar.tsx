"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Plus,
  Search,
  MessageSquare,
  History,
  Plug,
  Pin,
  MoreHorizontal,
  Pencil,
  Trash2,
  Zap,
} from "lucide-react";
import { cn, getDateGroup, truncate, type DateGroup } from "@/lib/utils";
import { UserMenu } from "@/components/layout/user-menu";
import { Logo } from "@/components/ui/logo";

export interface SidebarConversation {
  id: string;
  title: string;
  pinned: boolean;
  updatedAt: string;
  messages?: Array<{ content: string; role: string }>;
}

interface ChatSidebarProps {
  conversations: SidebarConversation[];
  user: { name: string; email: string; role?: string };
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
}

export function ChatSidebar({
  conversations,
  user,
  onNewChat,
  onDelete,
  onRename,
  onTogglePin,
}: ChatSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return conversations;
    const q = search.toLowerCase();
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages?.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, search]);

  // Group conversations by date
  const grouped = useMemo(() => {
    const groups = new Map<DateGroup | "Pinned", SidebarConversation[]>();

    // Pinned first
    const pinned = filtered.filter((c) => c.pinned);
    if (pinned.length > 0) {
      groups.set("Pinned", pinned);
    }

    // Then group unpinned by date
    const unpinned = filtered.filter((c) => !c.pinned);
    for (const conv of unpinned) {
      const group = getDateGroup(conv.updatedAt);
      const existing = groups.get(group) ?? [];
      existing.push(conv);
      groups.set(group, existing);
    }

    return groups;
  }, [filtered]);

  const startRename = (conv: SidebarConversation) => {
    setEditingId(conv.id);
    setEditTitle(conv.title);
    setMenuOpenId(null);
  };

  const submitRename = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="flex h-full flex-col bg-sidebar-bg">
      {/* Brand */}
      <div className="px-4 pt-3 text-xl">
        <Link href="/chat">
          <Logo />
        </Link>
      </div>

      {/* Top: New Chat + Search */}
      <div className="flex flex-col gap-2 p-3">
        <button
          onClick={onNewChat}
          className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <Plus className="h-4 w-4" />
          New chat
        </button>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      {/* Conversation list */}
      <nav className="flex-1 overflow-hidden px-2 pb-2">
        {Array.from(grouped.entries()).map(([group, convs]) => (
          <div key={group} className="mb-3">
            <h3 className="mb-1 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {group === "Pinned" ? (
                <span className="flex items-center gap-1">
                  <Pin className="h-3 w-3" /> Pinned
                </span>
              ) : (
                group
              )}
            </h3>
            {convs.map((conv) => {
              const isActive = pathname === `/chat/${conv.id}`;
              const isEditing = editingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={cn(
                    "group relative flex items-center rounded-md text-sm",
                    isActive
                      ? "bg-muted font-medium"
                      : "hover:bg-muted/50",
                  )}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={submitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") submitRename();
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="flex-1 rounded bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  ) : (
                    <>
                      <Link
                        href={`/chat/${conv.id}`}
                        className="flex flex-1 items-center gap-2 px-2 py-1.5"
                      >
                        <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">
                          {truncate(conv.title, 30)}
                        </span>
                      </Link>

                      {/* Action menu */}
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId(
                              menuOpenId === conv.id ? null : conv.id,
                            );
                          }}
                          className={cn(
                            "rounded p-1 hover:bg-muted",
                            menuOpenId === conv.id
                              ? "opacity-100"
                              : "opacity-0 group-hover:opacity-100",
                          )}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {menuOpenId === conv.id && (
                          <div className="absolute right-0 top-full z-10 mt-1 w-40 rounded-md border border-border bg-background p-1 shadow-lg">
                            <button
                              onClick={() => startRename(conv)}
                              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Rename
                            </button>
                            <button
                              onClick={() => {
                                onTogglePin(conv.id);
                                setMenuOpenId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"
                            >
                              <Pin className="h-3.5 w-3.5" />
                              {conv.pinned ? "Unpin" : "Pin"}
                            </button>
                            <button
                              onClick={() => {
                                onDelete(conv.id);
                                setMenuOpenId(null);
                                if (pathname === `/chat/${conv.id}`) {
                                  router.push("/chat");
                                }
                              }}
                              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive hover:bg-muted"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {filtered.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            {search ? "No conversations match your search" : "No conversations yet"}
          </p>
        )}
      </nav>

      {/* Bottom: Navigation links + User menu */}
      <div className="border-t border-sidebar-border p-2">
        <Link
          href="/history"
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted",
            pathname === "/history" && "bg-muted font-medium",
          )}
        >
          <History className="h-4 w-4" />
          History
        </Link>
        <Link
          href="/workflows"
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted",
            pathname === "/workflows" ||
              pathname.startsWith("/workflows/")
              ? "bg-muted font-medium"
              : "",
          )}
        >
          <Zap className="h-4 w-4" />
          Workflows
        </Link>
        <Link
          href="/connections"
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted",
            pathname === "/connections" && "bg-muted font-medium",
          )}
        >
          <Plug className="h-4 w-4" />
          Connections
        </Link>

        <div className="mt-2 border-t border-sidebar-border pt-2">
          <UserMenu name={user.name} email={user.email} role={user.role} />
        </div>
      </div>
    </div>
  );
}
