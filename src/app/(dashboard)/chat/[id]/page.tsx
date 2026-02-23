export default async function ChatConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Conversation</h1>
        <p className="mt-1 text-sm text-muted-foreground">ID: {id}</p>
        <p className="mt-2 text-muted-foreground">
          Chat UI coming in feature/chat-ui branch.
        </p>
      </div>
    </div>
  );
}
