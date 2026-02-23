import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, format, isToday, isYesterday, subDays, isAfter } from "date-fns";

// Tailwind class merger — handles conflicts like "px-2 px-4" → "px-4"
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Date formatting helpers
export function formatRelativeDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "MMM d, yyyy");
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "MMM d, yyyy 'at' h:mm a");
}

// Group conversations by date for sidebar display
export type DateGroup = "Today" | "Yesterday" | "Previous 7 Days" | "This Month" | "Older";

export function getDateGroup(date: Date | string): DateGroup {
  const d = typeof date === "string" ? new Date(date) : date;

  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  if (isAfter(d, subDays(new Date(), 7))) return "Previous 7 Days";
  if (isAfter(d, subDays(new Date(), 30))) return "This Month";
  return "Older";
}

// Truncate text with ellipsis
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + "...";
}

// SSE headers for streaming responses
export const sseHeaders = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
} as const;
