export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar — built in feature/chat-ui branch */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-sidebar-border bg-sidebar-bg md:block">
        <div className="flex h-full flex-col p-4">
          <h2 className="text-lg font-semibold">AssistFlow</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sidebar coming in feature/chat-ui
          </p>
        </div>
      </aside>

      {/* Main content area */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar — built in feature/chat-ui branch */}
        <header className="flex h-14 items-center border-b border-border px-4">
          <span className="text-sm text-muted-foreground">
            AssistFlow Dashboard
          </span>
        </header>

        <div className="flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  );
}
