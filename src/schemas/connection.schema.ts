import { z } from "zod";

export const toolkitSlugSchema = z
  .string()
  .regex(/^[a-z0-9_-]+$/, "Invalid toolkit slug")
  .max(100);

export const authorizeConnectionSchema = z.object({
  toolkitSlug: toolkitSlugSchema,
});

export type AuthorizeConnectionInput = z.infer<
  typeof authorizeConnectionSchema
>;
