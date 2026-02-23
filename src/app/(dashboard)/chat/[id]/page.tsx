"use client";

import { use } from "react";
import { ChatWindow } from "@/components/chat/chat-window";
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

  return (
    <div className="flex h-full flex-col">
      {error && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
        </div>
      )}
      <ChatWindow
        messages={messages}
        streamingText={streamingText}
        isLoading={isLoading}
        onSendMessage={sendMessage}
      />
    </div>
  );
}
