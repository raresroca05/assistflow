import { cn, formatRelativeDate } from "@/lib/utils";
import { Bot, User } from "lucide-react";

export interface ChatMessage {
  id: string;
  role: string;
  content: string;
  toolCalls?: unknown;
  toolResults?: unknown;
  createdAt: string;
}

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
}

export function MessageBubble({ message, isStreaming }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex gap-3",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-primary" : "bg-muted",
        )}
      >
        {isUser ? (
          <User className="h-4 w-4 text-white" />
        ) : (
          <Bot className="h-4 w-4 text-foreground" />
        )}
      </div>

      {/* Message content */}
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-4 py-2.5",
          isUser
            ? "bg-primary text-white"
            : "bg-muted text-foreground",
        )}
      >
        <div className="whitespace-pre-wrap break-words text-sm">
          {message.content}
          {isStreaming && (
            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-full bg-current" />
          )}
        </div>

        {/* Tool call cards placeholder — wired in feature/ai-integration */}
        {message.toolCalls != null && (
          <div className="mt-2 rounded-md border border-border/50 bg-background/50 p-2 text-xs text-muted-foreground">
            Tool calls executed
          </div>
        )}

        <p
          className={cn(
            "mt-1 text-xs opacity-60",
            isUser ? "text-right" : "text-left",
          )}
        >
          {formatRelativeDate(message.createdAt)}
        </p>
      </div>
    </div>
  );
}
