import { z } from "zod";

export const createWorkflowSchema = z.object({
  prompt: z
    .string()
    .min(1, "Prompt cannot be empty")
    .max(32000, "Prompt too long")
    .transform((s) => s.trim()),
  intervalValue: z
    .number()
    .int("Must be a whole number")
    .min(1, "Minimum interval is 1")
    .max(365, "Maximum interval is 365"),
  intervalUnit: z.enum(["HOUR", "DAY", "WEEK", "MONTH"]),
  active: z.boolean().optional().default(true),
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
