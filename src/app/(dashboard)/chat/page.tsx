"use client";

import { useRouter } from "next/navigation";
import { useSidebarConversations } from "@/hooks/useChat";
import { Bot, Plus } from "lucide-react";

export default function ChatPage() {
  const router = useRouter();
  const { createConversation } = useSidebarConversations();

  const handleNewChat = async () => {
    const id = await createConversation();
    if (id) router.push(`/chat/${id}`);
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Bot className="h-8 w-8 text-muted-foreground" />
      </div>
      <h1 className="mt-6 text-2xl font-semibold">Welcome to AssistFlow</h1>
      <p className="mt-2 max-w-md text-center text-muted-foreground">
        Start a conversation to chat with your AI assistant, or use your
        connected apps to automate tasks.
      </p>
      <button
        onClick={handleNewChat}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary/90"
      >
        <Plus className="h-4 w-4" />
        Start a new chat
      </button>
    </div>
  );
}
