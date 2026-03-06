# Service Objects Pattern

AssistFlow uses a Service Object architecture inspired by Rails service objects, adapted for TypeScript and Next.js. This document defines the rules and conventions for the service layer.

## Core Principle

Route handlers and server actions are thin controllers. All business logic lives in service objects.

## Service Object Rules

### 1. Single Responsibility

Each service handles one domain:

| Service | Domain |
|---------|--------|
| `AuthService` | Registration, login, password reset, account lockout |
| `ChatService` | Create conversation, send message, rename, pin, delete |
| `HistoryService` | Search, paginate, bulk actions, export |
| `AiService` | Anthropic API completions, streaming, tool call loop |
| `ConnectionService` | Composio OAuth, connect/disconnect, status check |
| `ToolkitService` | Admin toolkit enable/disable, list all available |
| `UserService` | Profile updates, password change, session management |
| `AdminService` | User management, audit log queries |
| `AuditService` | Write and query audit logs |
| `WorkflowService` | Scheduled AI workflows, execution, cron |
| `UsageService` | Token quota enforcement, usage tracking, connection limits |
| `BillingService` | Stripe checkout, portal, webhook processing |

### 2. Public Methods Are the Interface

Each public method represents one use case (like a Rails service object's `call` method):

```typescript
class ChatService extends BaseService {
  async createConversation(userId: string): Promise<Result<Conversation>> { ... }
  async sendMessage(params: SendMessageParams): Promise<Result<{ stream: ReadableStream }>> { ... }
  async renameConversation(params: RenameParams): Promise<Result<Conversation>> { ... }
  async deleteConversation(params: DeleteParams): Promise<Result<void>> { ... }
}
```

### 3. Services Own Validation

Every service method validates its input using Zod schemas before proceeding:

```typescript
async sendMessage(params: SendMessageParams): Promise<Result<{ stream: ReadableStream }>> {
  // 1. Validate
  const parsed = messageSchema.safeParse({ message: params.message });
  if (!parsed.success) return this.fail("Invalid message");

  // ... rest of method
}
```

Schemas are imported from `src/schemas/` or defined alongside the service. The `schemas/` directory is the preferred location for shared schemas.

### 4. Services Own Authorization

Every public method verifies the caller has permission before executing:

```typescript
async sendMessage(params: SendMessageParams): Promise<Result<{ stream: ReadableStream }>> {
  // 1. Validate (above)

  // 2. Authorize -- verify conversation ownership
  const conversation = await ChatRepository.findByIdAndUser(
    params.conversationId,
    params.userId
  );
  if (!conversation) return this.fail("Not found", 404);

  // ... rest of method
}
```

This is defense-in-depth: middleware enforces authentication, but services enforce authorization at the resource level.

### 5. Services Return Typed Results

Services return `Result<T, E>` instead of throwing exceptions:

```typescript
export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E };

export abstract class BaseService {
  protected ok<T>(data: T): Result<T> {
    return { success: true, data };
  }

  protected fail(message: string, statusCode: number = 400): Result<never> {
    return { success: false, error: new AppError(message, statusCode) };
  }
}
```

The only exception: `requireAuth()` and `requireAdmin()` throw `AuthError` because authentication failures should short-circuit the entire request.

### 6. Services Call Repositories, Never Prisma Directly

```typescript
// CORRECT -- service calls repository
const conversation = await ChatRepository.findByIdAndUser(conversationId, userId);

// WRONG -- service calls Prisma directly
const conversation = await prisma.conversation.findFirst({
  where: { id: conversationId, userId },
});
```

This ensures all data access is centralized, reusable, and consistently scoped to the user.

### 7. Services Can Call Other Services

For cross-domain operations, services compose by calling other services:

```typescript
class ChatService extends BaseService {
  async sendMessage(params: SendMessageParams): Promise<Result<{ stream: ReadableStream }>> {
    // ... validate, authorize ...

    // Cross-domain: delegate AI processing to AiService
    const aiResult = await aiService.streamCompletion({
      conversationId: params.conversationId,
      message: params.message,
      userId: params.userId,
    });

    // Cross-domain: if tool calls, delegate to ConnectionService
    // ...
  }
}
```

### 8. Services Log Audit Events

All security-relevant actions are logged within the service method:

```typescript
async createConversation(userId: string): Promise<Result<Conversation>> {
  const conversation = await ChatRepository.create(userId);

  await auditLog({
    userId,
    action: "CONVERSATION_CREATED",
    resource: `conversation:${conversation.id}`,
  });

  return this.ok(conversation);
}
```

## Complete Example: Thin Controller to Thick Service

### Route handler (thin controller)

```typescript
// src/app/api/chat/[id]/messages/route.ts
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) return unauthorized();

  const body = await req.json();
  const result = await chatService.sendMessage({
    userId: session.user.id,
    conversationId: params.id,
    message: body.message,
  });

  if (!result.success) return errorResponse(result.error);
  return new Response(result.data.stream, { headers: sseHeaders });
}
```

### Service (thick business logic)

```typescript
// src/services/chat.service.ts
class ChatService extends BaseService {
  async sendMessage(params: {
    userId: string;
    conversationId: string;
    message: string;
  }): Promise<Result<{ stream: ReadableStream }>> {
    // 1. Validate
    const parsed = messageSchema.safeParse({ message: params.message });
    if (!parsed.success) return this.fail("Invalid message");

    // 2. Authorize -- verify ownership
    const conversation = await ChatRepository.findByIdAndUser(
      params.conversationId,
      params.userId
    );
    if (!conversation) return this.fail("Not found", 404);

    // 3. Execute -- save message, call AI, handle tool calls
    await MessageRepository.create({
      conversationId: params.conversationId,
      role: "user",
      content: parsed.data.message,
    });

    const stream = await aiService.streamCompletion({ ... });

    // 4. Audit
    await auditLog({
      userId: params.userId,
      action: "CONVERSATION_CREATED",
      resource: `conversation:${params.conversationId}`,
    });

    return this.ok({ stream });
  }
}
```

## Testing Services

Services are designed to be testable in isolation:

- Mock repositories to test business logic without a database
- Mock other services to test cross-domain composition
- Test validation by passing invalid input and asserting `Result.success === false`
- Test authorization by passing wrong `userId` values

## Related Documentation

- [Architecture Overview](overview.md)
- [Repository Pattern](repository-pattern.md)
- [ADR-002: Service Objects Pattern](../adr/002-service-objects-pattern.md)
