"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { SessionProvider } from "next-auth/react";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useSidebarConversations } from "@/hooks/useChat";
import { cn } from "@/lib/utils";

function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const {
    conversations,
    createConversation,
    deleteConversation,
    renameConversation,
    togglePin,
  } = useSidebarConversations();

  const handleNewChat = async () => {
    const id = await createConversation();
    if (id) router.push(`/chat/${id}`);
  };

  const user = session?.user ?? { name: "User", email: "" };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex-shrink-0 border-r border-sidebar-border transition-all duration-200",
          sidebarOpen ? "w-64" : "w-0 overflow-hidden",
        )}
      >
        <ChatSidebar
          conversations={conversations}
          user={{
            name: user.name ?? "User",
            email: user.email ?? "",
            role: (user as { role?: string }).role,
          }}
          onNewChat={handleNewChat}
          onDelete={deleteConversation}
          onRename={renameConversation}
          onTogglePin={togglePin}
        />
      </aside>

      {/* Main content */}
      <main className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />
        <div className="flex-1 overflow-hidden">{children}</div>
      </main>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <DashboardShell>{children}</DashboardShell>
    </SessionProvider>
  );
}
