# Repository Pattern

Repositories in AssistFlow are the data access layer. They encapsulate all Prisma queries and ensure consistent, secure data access across the application.

## Core Principles

1. **Pure Prisma queries** -- repositories contain only data access code, no business logic
2. **Every query includes userId** -- all queries touching user data are scoped to the requesting user
3. **Return domain objects** -- repositories return plain objects, not Prisma-specific types
4. **Reusable across services** -- the same repository method can be called by multiple services
5. **Never called from routes** -- only services call repositories

## Repository Structure

Each repository corresponds to a database model and lives in `src/repositories/`:

| Repository | Model | Used by |
|------------|-------|---------|
| `UserRepository` | `User` | AuthService, UserService, AdminService |
| `ChatRepository` | `Conversation` | ChatService, HistoryService |
| `MessageRepository` | `Message` | ChatService, AiService |
| `ConnectionRepository` | `UserConnection` | ConnectionService |
| `ToolkitRepository` | `ToolkitConfig` | ToolkitService, ConnectionService |
| `SessionRepository` | `UserSession` | UserService |
| `AuditRepository` | `AuditLog` | AuditService, AdminService |
| `WorkflowRepository` | `Workflow` | WorkflowService |
| `WorkflowExecutionRepository` | `WorkflowExecution` | WorkflowService |
| `SubscriptionRepository` | `Subscription` | BillingService, UsageService |
| `TokenUsageRepository` | `TokenUsage` | UsageService, AiService |

## Base Repository

A base repository provides shared helpers:

```typescript
// src/repositories/base.repository.ts

export class BaseRepository {
  /**
   * Build pagination params for Prisma
   */
  static paginate(page: number, limit: number) {
    return {
      skip: (page - 1) * limit,
      take: limit,
    };
  }

  /**
   * Default soft-delete filter -- exclude DELETED records
   */
  static notDeleted() {
    return { status: { not: "DELETED" } };
  }
}
```

## User Scoping Convention

The most important convention: every query that accesses user-owned data must include `userId` in the WHERE clause. This prevents data leakage between users.

```typescript
// CORRECT -- scoped to userId
static async findByIdAndUser(id: string, userId: string) {
  return prisma.conversation.findFirst({
    where: { id, userId },
  });
}

// WRONG -- no userId scope, any user could access any conversation
static async findById(id: string) {
  return prisma.conversation.findFirst({
    where: { id },
  });
}
```

The only exceptions are:

- Admin queries that intentionally span all users (e.g., user management)
- Lookup by unique identifier that is not user-scoped (e.g., `User.findByEmail`)
- Append-only tables like `AuditLog` where the insert is scoped but reads may span users (admin only)

## Example: Chat Repository

```typescript
// src/repositories/chat.repository.ts
import { prisma } from "@/lib/prisma";

export class ChatRepository {

  static async create(userId: string) {
    return prisma.conversation.create({
      data: { userId, title: "New Chat" },
    });
  }

  static async findByIdAndUser(id: string, userId: string) {
    return prisma.conversation.findFirst({
      where: { id, userId, status: { not: "DELETED" } },
    });
  }

  static async findPaginated(params: {
    userId: string;
    page: number;
    limit: number;
    search?: string;
    status: string;
    sort: string;
  }) {
    const where: any = { userId: params.userId };

    if (params.status !== "ALL") {
      where.status = params.status;
    } else {
      where.status = { not: "DELETED" };
    }

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: "insensitive" } },
        { messages: { some: { content: { contains: params.search, mode: "insensitive" } } } },
      ];
    }

    const orderBy =
      params.sort === "oldest" ? { createdAt: "asc" as const }
      : params.sort === "title" ? { title: "asc" as const }
      : { updatedAt: "desc" as const };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
          _count: { select: { messages: true } },
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    return { conversations, total };
  }

  static async filterOwnedIds(userId: string, ids: string[]) {
    const owned = await prisma.conversation.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true },
    });
    return owned.map((c) => c.id);
  }

  static async updateManyStatus(ids: string[], status: string) {
    return prisma.conversation.updateMany({
      where: { id: { in: ids } },
      data: { status },
    });
  }

  static async findAllWithMessages(userId: string) {
    return prisma.conversation.findMany({
      where: { userId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  }
}
```

## What Belongs in Repositories vs. Services

| Concern | Where |
|---------|-------|
| Prisma query construction | Repository |
| Filtering by userId | Repository |
| Pagination math (skip/take) | Repository |
| Search query building | Repository |
| Input validation (Zod) | Service |
| Authorization checks | Service |
| Business rules and conditionals | Service |
| Calling other services | Service |
| Audit logging | Service |
| Error handling and Result wrapping | Service |

## Repository Method Naming Conventions

| Pattern | Meaning | Example |
|---------|---------|---------|
| `findById` | Find a single record by ID | `UserRepository.findById(id)` |
| `findByIdAndUser` | Find scoped to user | `ChatRepository.findByIdAndUser(id, userId)` |
| `findPaginated` | Paginated list query | `ChatRepository.findPaginated(params)` |
| `create` | Insert a new record | `MessageRepository.create(data)` |
| `update` | Update an existing record | `UserRepository.update(id, data)` |
| `updateManyStatus` | Batch status update | `ChatRepository.updateManyStatus(ids, status)` |
| `delete` | Hard delete (rare) | Generally not used; prefer soft delete |
| `count` | Count matching records | `AuditRepository.countByAction(action)` |

## Related Documentation

- [Architecture Overview](overview.md)
- [Service Objects Pattern](service-objects.md)
- [Data Model](data-model.md)
