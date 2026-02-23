import { z } from "zod";

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z
    .string()
    .max(200)
    .optional()
    .transform((s) => s?.trim()),
  status: z.enum(["ACTIVE", "ARCHIVED", "ALL"]).default("ACTIVE"),
  sort: z.enum(["newest", "oldest", "title"]).default("newest"),
});

export const bulkActionSchema = z.object({
  action: z.enum(["delete", "archive", "unarchive"]),
  conversationIds: z.array(z.string().cuid()).min(1).max(100),
});

export type HistoryQueryInput = z.infer<typeof historyQuerySchema>;
export type BulkActionInput = z.infer<typeof bulkActionSchema>;
