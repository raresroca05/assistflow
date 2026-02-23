import { AppError } from "@/lib/errors";

export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E };

export abstract class BaseService {
  protected ok<T>(data: T): Result<T> {
    return { success: true, data };
  }

  protected fail(message: string, statusCode: number = 400): Result<never> {
    return { success: false, error: new AppError(message, statusCode) };
  }
}
