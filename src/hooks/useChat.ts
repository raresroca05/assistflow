"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { ChatMessage } from "@/components/chat/message-bubble";
import type { SidebarConversation } from "@/components/chat/chat-sidebar";

interface UseChatOptions {
  conversationId?: string;
}

export function useChat({ conversationId }: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load messages when conversation changes
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    async function loadMessages() {
      try {
        const res = await fetch(`/api/chat/${conversationId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          setMessages(data.messages ?? []);
        }
      } catch {
        // Silently fail — will show empty chat
      }
    }

    loadMessages();
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!conversationId || isLoading) return;

      setError(null);
      setIsLoading(true);
      setStreamingText("");

      // Optimistically add user message
      const userMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        role: "user",
        content,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);

      // Abort any previous stream
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`/api/chat/${conversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to send message");
        }

        // Read the SSE stream
        const reader = res.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;

            try {
              const payload = JSON.parse(line.slice(6));

              if (payload.type === "text_delta") {
                accumulated += payload.text;
                setStreamingText(accumulated);
              }

              if (payload.type === "tool_use") {
                // Show tool execution in streaming
                setStreamingText(
                  accumulated + `\n\n_Using tool: ${payload.tool}..._`,
                );
              }

              if (payload.type === "error") {
                setError(payload.error || "AI service error");
              }

              if (payload.type === "done") {
                // Replace streaming with final message
                const assistantMsg: ChatMessage = {
                  id: payload.messageId,
                  role: "assistant",
                  content: accumulated,
                  createdAt: new Date().toISOString(),
                };
                setMessages((prev) => [...prev, assistantMsg]);
                setStreamingText("");
              }
            } catch {
              // Skip malformed events
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to send message",
        );
      } finally {
        setIsLoading(false);
        setStreamingText("");
      }
    },
    [conversationId, isLoading],
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    if (streamingText) {
      // Keep whatever text was streamed so far
      const partialMsg: ChatMessage = {
        id: `partial-${Date.now()}`,
        role: "assistant",
        content: streamingText,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, partialMsg]);
      setStreamingText("");
    }
    setIsLoading(false);
  }, [streamingText]);

  return {
    messages,
    streamingText,
    isLoading,
    error,
    sendMessage,
    stopStreaming,
  };
}

// Sidebar conversation management
export function useSidebarConversations() {
  const [conversations, setConversations] = useState<SidebarConversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/chat");
      if (!res.ok) return;
      const data = await res.json();
      setConversations(data.conversations ?? []);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createConversation = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) return null;
      const data = await res.json();
      await refresh();
      return data.id;
    } catch {
      return null;
    }
  }, [refresh]);

  const deleteConversation = useCallback(
    async (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      try {
        await fetch(`/api/chat/${id}`, { method: "DELETE" });
      } catch {
        // Revert on failure
        refresh();
      }
    },
    [refresh],
  );

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title } : c)),
      );
      try {
        await fetch(`/api/chat/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        });
      } catch {
        refresh();
      }
    },
    [refresh],
  );

  const togglePin = useCallback(
    async (id: string) => {
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
      );
      try {
        await fetch(`/api/chat/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ togglePin: true }),
        });
        await refresh();
      } catch {
        refresh();
      }
    },
    [refresh],
  );

  return {
    conversations,
    loading,
    refresh,
    createConversation,
    deleteConversation,
    renameConversation,
    togglePin,
  };
}
