"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { cn, formatRelativeDate, truncate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 as LoaderIcon } from "lucide-react";
import {
  Search,
  Loader2,
  MessageSquare,
  Trash2,
  Archive,
  ArchiveRestore,
  Download,
  CheckSquare,
  Square,
  Pin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface HistoryConversation {
  id: string;
  title: string;
  status: string;
  pinned: boolean;
  updatedAt: string;
  createdAt: string;
  messages: Array<{ content: string; role: string }>;
  _count: { messages: number };
}

function HistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [conversations, setConversations] = useState<HistoryConversation[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // URL state
  const page = parseInt(searchParams.get("page") ?? "1");
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "ACTIVE";
  const sort = searchParams.get("sort") ?? "newest";

  const setUrlParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value && value !== "1" && key === "page") {
        params.set(key, value);
      } else if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      if (key !== "page") params.delete("page"); // Reset page on filter change
      router.push(`/history?${params.toString()}`);
    },
    [router, searchParams],
  );

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        status,
        sort,
      });
      if (search) params.set("search", search);

      const res = await fetch(`/api/history?${params}`);
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 0);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, [page, search, status, sort]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Search debounce
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== search) {
        setUrlParam("search", searchInput);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, search, setUrlParam]);

  // Bulk actions
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === conversations.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(conversations.map((c) => c.id)));
    }
  };

  const bulkAction = async (action: "delete" | "archive" | "unarchive") => {
    if (selected.size === 0) return;
    try {
      const res = await fetch("/api/history/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          conversationIds: Array.from(selected),
        }),
      });
      if (res.ok) {
        setSelected(new Set());
        fetchHistory();
      }
    } catch {
      // Silently fail
    }
  };

  const exportData = async () => {
    window.open("/api/history/export", "_blank");
  };

  return (
    <div className="overflow-y-auto p-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Chat History</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {total} conversation{total !== 1 ? "s" : ""}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={exportData}>
            <Download className="mr-1 h-4 w-4" />
            Export
          </Button>
        </div>

        {/* Filters */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search conversations..."
              className="pl-10"
            />
          </div>

          <div className="flex gap-1 rounded-md border border-border p-0.5">
            {["ACTIVE", "ARCHIVED", "ALL"].map((s) => (
              <button
                key={s}
                onClick={() => setUrlParam("status", s)}
                className={cn(
                  "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                  status === s
                    ? "bg-primary text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <select
            value={sort}
            onChange={(e) => setUrlParam("sort", e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">By title</option>
          </select>
        </div>

        {/* Bulk actions */}
        {selected.size > 0 && (
          <div className="mt-4 flex items-center gap-2 rounded-md bg-muted px-4 py-2">
            <span className="text-sm font-medium">
              {selected.size} selected
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => bulkAction("archive")}
            >
              <Archive className="mr-1 h-3.5 w-3.5" />
              Archive
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => bulkAction("unarchive")}
            >
              <ArchiveRestore className="mr-1 h-3.5 w-3.5" />
              Unarchive
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => bulkAction("delete")}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        )}

        {/* Conversation list */}
        <div className="mt-4 space-y-1">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">
              {search
                ? "No conversations match your search"
                : "No conversations yet"}
            </p>
          ) : (
            <>
              {/* Select all header */}
              <div className="flex items-center gap-2 px-2 py-1.5">
                <button onClick={toggleSelectAll}>
                  {selected.size === conversations.length ? (
                    <CheckSquare className="h-4 w-4 text-primary" />
                  ) : (
                    <Square className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                <span className="text-xs text-muted-foreground">
                  Select all
                </span>
              </div>

              {conversations.map((conv) => {
                const lastMessage = conv.messages?.[0];
                return (
                  <div
                    key={conv.id}
                    className="flex items-center gap-2 rounded-md border border-border px-3 py-3 hover:bg-muted/50"
                  >
                    <button onClick={() => toggleSelect(conv.id)}>
                      {selected.has(conv.id) ? (
                        <CheckSquare className="h-4 w-4 text-primary" />
                      ) : (
                        <Square className="h-4 w-4 text-muted-foreground" />
                      )}
                    </button>

                    <Link
                      href={`/chat/${conv.id}`}
                      className="flex flex-1 items-center gap-3"
                    >
                      <MessageSquare className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <div className="flex-1 overflow-hidden">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">
                            {conv.title}
                          </span>
                          {conv.pinned && (
                            <Pin className="h-3 w-3 text-primary" />
                          )}
                          {conv.status === "ARCHIVED" && (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                              Archived
                            </span>
                          )}
                        </div>
                        {lastMessage && (
                          <p className="truncate text-sm text-muted-foreground">
                            {truncate(lastMessage.content, 80)}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeDate(conv.updatedAt)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {conv._count.messages} msg
                          {conv._count.messages !== 1 ? "s" : ""}
                        </p>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setUrlParam("page", String(page - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setUrlParam("page", String(page + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-16">
          <LoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
