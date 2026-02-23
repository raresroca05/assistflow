"use client";

import { useRef, useEffect } from "react";
import { MessageBubble, type ChatMessage } from "./message-bubble";
import { ChatInput } from "./chat-input";
import { Loader2, Bot } from "lucide-react";

interface ChatWindowProps {
  messages: ChatMessage[];
  streamingText?: string;
  isLoading?: boolean;
  onSendMessage: (message: string) => void;
}

export function ChatWindow({
  messages,
  streamingText,
  isLoading = false,
  onSendMessage,
}: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, streamingText]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Messages area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-6"
      >
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.length === 0 && !streamingText && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Bot className="h-7 w-7 text-muted-foreground" />
              </div>
              <h2 className="mt-4 text-lg font-semibold">
                How can I help you?
              </h2>
              <p className="mt-1 text-center text-sm text-muted-foreground">
                Ask me anything or let me help you with tasks across your
                connected apps.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}

          {/* Streaming assistant response */}
          {streamingText && (
            <MessageBubble
              message={{
                id: "streaming",
                role: "assistant",
                content: streamingText,
                createdAt: new Date().toISOString(),
              }}
              isStreaming
            />
          )}

          {/* Loading indicator (waiting for response) */}
          {isLoading && !streamingText && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Thinking...
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <ChatInput
        onSend={onSendMessage}
        disabled={isLoading}
      />
    </div>
  );
}
