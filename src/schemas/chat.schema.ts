import { z } from "zod";

export const messageSchema = z.object({
  message: z
    .string()
    .min(1, "Message cannot be empty")
    .max(32000, "Message too long")
    .transform((s) => s.trim()),
});

export const conversationTitleSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title too long")
    .transform((s) => s.trim()),
});

export const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
});

export type MessageInput = z.infer<typeof messageSchema>;
export type ConversationTitleInput = z.infer<typeof conversationTitleSchema>;
