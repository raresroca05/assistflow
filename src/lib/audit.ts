import { prisma } from "./prisma";

// ASVS 7.1.1 — log all authentication events
// ASVS 7.1.2 — log all access control failures
// ASVS 7.2.1 — include who, what, when, where

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "REGISTER"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_COMPLETED"
  | "ACCOUNT_LOCKED"
  | "ACCOUNT_UNLOCKED"
  | "ACCOUNT_DEACTIVATED"
  | "ADMIN_ACCESS_DENIED"
  | "CONVERSATION_CREATED"
  | "CONVERSATION_DELETED"
  | "CONVERSATION_BULK_DELETED"
  | "CONNECTION_AUTHORIZED"
  | "CONNECTION_REVOKED"
  | "TOOLKIT_ENABLED"
  | "TOOLKIT_DISABLED"
  | "TOOL_EXECUTED"
  | "TOOL_EXECUTION_FAILED"
  | "DATA_EXPORT_REQUESTED"
  | "REGISTER_DUPLICATE_EMAIL"
  | "ACCOUNT_DELETED"
  | "RATE_LIMIT_EXCEEDED"
  | "SESSION_TERMINATED"
  | "ADMIN_USER_MODIFIED"
  | "WORKFLOW_CREATED"
  | "WORKFLOW_PAUSED"
  | "WORKFLOW_RESUMED"
  | "WORKFLOW_DELETED"
  | "SUBSCRIPTION_CHECKOUT_STARTED"
  | "SUBSCRIPTION_CREATED"
  | "SUBSCRIPTION_UPDATED"
  | "SUBSCRIPTION_CANCELED"
  | "SUBSCRIPTION_PAYMENT_FAILED"
  | "TOKEN_LIMIT_REACHED"
  | "CONNECTION_LIMIT_REACHED";

// Sensitive keys that must never appear in audit logs
const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "secret",
  "apiKey",
  "access_token",
  "refresh_token",
  "hashedPassword",
]);

interface AuditLogInput {
  userId?: string;
  action: AuditAction;
  resource?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function auditLog(input: AuditLogInput): Promise<void> {
  try {
    // ASVS 7.3.1 — never log sensitive data (passwords, tokens, secrets)
    const sanitizedMetadata = input.metadata
      ? Object.fromEntries(
          Object.entries(input.metadata).filter(
            ([key]) => !SENSITIVE_KEYS.has(key),
          ),
        )
      : undefined;

    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        resource: input.resource,
        metadata: (sanitizedMetadata as Record<string, string | number | boolean | null>) ?? undefined,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent?.substring(0, 500), // Truncate to prevent abuse
        createdAt: new Date(),
      },
    });
  } catch (error) {
    // Audit logging must never break the application
    console.error("[AUDIT] Failed to write audit log:", error);
  }
}
