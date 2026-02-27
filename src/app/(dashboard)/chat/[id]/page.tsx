"use client";

import { use } from "react";
import { ChatWindow } from "@/components/chat/chat-window";
import { UpgradePrompt } from "@/components/billing/upgrade-prompt";
import { useChat } from "@/hooks/useChat";

export default function ChatConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { messages, streamingText, isLoading, error, sendMessage } = useChat({
    conversationId: id,
  });

  const isLimitError =
    error?.toLowerCase().includes("token limit") ||
    error?.toLowerCase().includes("limit reached");

  return (
    <div className="flex h-full flex-col">
      {error &&
        (isLimitError ? (
          <div className="border-b border-border px-4 py-2">
            <UpgradePrompt message={error} />
          </div>
        ) : (
          <div className="border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive">
            {error}
          </div>
        ))}
      <ChatWindow
        messages={messages}
        streamingText={streamingText}
        isLoading={isLoading}
        onSendMessage={sendMessage}
      />
    </div>
  );
}
