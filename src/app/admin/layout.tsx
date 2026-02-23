export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Admin sidebar */}
      <aside className="hidden w-56 flex-shrink-0 border-r border-sidebar-border bg-sidebar-bg md:block">
        <div className="flex h-full flex-col p-4">
          <h2 className="text-lg font-semibold">Admin</h2>
          <nav className="mt-4 flex flex-col gap-1">
            <span className="rounded px-3 py-2 text-sm text-muted-foreground">
              Dashboard
            </span>
            <span className="rounded px-3 py-2 text-sm text-muted-foreground">
              Toolkits
            </span>
            <span className="rounded px-3 py-2 text-sm text-muted-foreground">
              Users
            </span>
            <span className="rounded px-3 py-2 text-sm text-muted-foreground">
              Audit Log
            </span>
          </nav>
        </div>
      </aside>

      <main className="flex flex-1 flex-col overflow-auto p-8">
        {children}
      </main>
    </div>
  );
}
