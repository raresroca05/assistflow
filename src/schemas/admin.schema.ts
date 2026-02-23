import { z } from "zod";

export const toolkitToggleSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9_-]+$/)
    .max(100),
  enabled: z.boolean(),
});

export const userQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z
    .string()
    .max(200)
    .optional()
    .transform((s) => s?.trim()),
  role: z.enum(["USER", "ADMIN", "ALL"]).default("ALL"),
});

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().max(50).optional(),
  userId: z.string().cuid().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export type ToolkitToggleInput = z.infer<typeof toolkitToggleSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;
