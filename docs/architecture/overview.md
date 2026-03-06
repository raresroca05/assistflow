# Architecture Overview

AssistFlow uses a layered architecture inspired by the Service Objects pattern from Rails, adapted for TypeScript and Next.js. The core principle is that route handlers and server actions act as thin controllers, while all business logic lives in service objects.

## System Architecture Diagram

```
+-------------------------------------------------------------+
|  PRESENTATION LAYER                                          |
|  app/ routes, pages, server actions (thin controllers)       |
|  components/ (React UI)                                      |
|  hooks/ (client-side state)                                  |
|                                                              |
|  Responsibilities:                                           |
|  - Parse HTTP requests                                       |
|  - Extract session / authenticate caller                     |
|  - Call ONE service method                                   |
|  - Map Result<T> to HTTP response                            |
|  - Maximum 10-15 lines per route handler                     |
+-------------------------------+-----------------------------+
                                |
                                v
+-------------------------------------------------------------+
|  SERVICE LAYER (all business logic lives here)               |
|  services/ -- one service class per domain                   |
|                                                              |
|  Each service method:                                        |
|  1. Validates input (Zod schemas)                            |
|  2. Authorizes the caller                                    |
|  3. Executes business logic                                  |
|  4. Logs audit events                                        |
|  5. Returns Result<T> (never throws)                         |
|                                                              |
|  Services:                                                   |
|  AuthService | ChatService | HistoryService | AiService      |
|  ConnectionService | ToolkitService | UserService            |
|  AdminService | AuditService | WorkflowService              |
|  UsageService | BillingService                               |
+-------------------------------+-----------------------------+
                                |
                                v
+-------------------------------------------------------------+
|  REPOSITORY LAYER (data access only)                         |
|  repositories/ -- Prisma queries, scoped and reusable        |
|                                                              |
|  Rules:                                                      |
|  - Pure data access, no business logic                       |
|  - Every user-data query includes userId in WHERE clause     |
|  - Return domain objects, not Prisma types                   |
|  - Never called directly from routes, only via services      |
|                                                              |
|  Repositories:                                               |
|  UserRepo | ChatRepo | MessageRepo | ConnectionRepo         |
|  ToolkitRepo | SessionRepo | AuditRepo | WorkflowRepo       |
|  WorkflowExecutionRepo | SubscriptionRepo | TokenUsageRepo  |
+-------------------------------+-----------------------------+
                                |
                                v
+-------------------------------------------------------------+
|  INFRASTRUCTURE LAYER                                        |
|  lib/ -- clients, configs, utilities (zero business logic)   |
|                                                              |
|  External SDKs and clients:                                  |
|  Prisma (DB) | Anthropic (AI) | Composio (Tools)            |
|  NextAuth (Auth) | Upstash (Rate Limiting) | Pino (Logging) |
|  Stripe (Billing)                                           |
|                                                              |
|  Utilities:                                                  |
|  errors.ts | sanitize.ts | csrf.ts | rate-limit.ts           |
+-------------------------------------------------------------+
```

## Request Flow Example

A typical request flows through the layers like this:

```
Browser
  |
  | POST /api/chat/abc123/messages  { message: "Send an email to..." }
  |
  v
Route Handler (thin controller)              [Presentation Layer]
  |-- Authenticate via NextAuth session
  |-- Extract request body
  |-- Call chatService.sendMessage(...)
  |
  v
ChatService.sendMessage(...)                 [Service Layer]
  |-- Validate input with Zod schema
  |-- Authorize: verify conversation ownership
  |-- Save user message via MessageRepository
  |-- Call AiService to get streaming response
  |-- AiService calls Anthropic API
  |-- If tool calls: call ComposioService
  |-- Save assistant response
  |-- Log audit event
  |-- Return Result<{ stream }>
  |
  v
ChatRepository / MessageRepository           [Repository Layer]
  |-- Prisma queries scoped to userId
  |-- Return domain objects
  |
  v
Prisma Client / Anthropic SDK / Composio SDK [Infrastructure Layer]
  |-- Database queries
  |-- AI API calls
  |-- Tool execution
```

## Key Architecture Rules

### Route handlers (thin controllers)

- Parse request, extract session, call one service method, return response
- Maximum 10-15 lines of code per handler
- No Prisma imports, no business logic, no direct SDK calls
- Pattern: `authenticate -> call service -> map result to HTTP response`

### Services

- Own all business logic, validation, authorization, and audit logging
- Each public method represents one use case
- May call other services for cross-domain operations
- Return `Result<T>` -- never throw (except re-throwing auth errors)
- Stateless -- no instance variables that persist across calls

### Repositories

- Pure data access via Prisma queries
- Every query that touches user data MUST include `userId` in the WHERE clause
- Return domain objects, not Prisma-specific types
- Reusable across services
- No business logic -- no conditionals beyond query building

### Schemas (Zod)

- Centralized in `src/schemas/`, one file per domain
- Imported by services (mandatory) and optionally by client components (for UI validation)
- Single source of truth for validation rules

### Infrastructure (lib/)

- SDK client singletons, configuration, low-level utilities
- Zero business logic -- if you are adding a conditional about domain rules, it belongs in a service

## Related Documentation

- [Service Objects Pattern](service-objects.md) -- detailed rules and examples
- [Repository Pattern](repository-pattern.md) -- data access conventions
- [Data Model](data-model.md) -- ER diagram and schema decisions
- [Architecture Decision Records](../adr/) -- why these patterns were chosen
