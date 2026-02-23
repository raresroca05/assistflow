import type { AppError } from "@/lib/errors";

// Result type used by all services — never throw from services
export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E };

// Standard paginated response shape
export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
