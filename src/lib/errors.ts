// ASVS 7.4.1 — generic error messages to users
// ASVS 14.2.1 — never leak stack traces, internal paths, or library versions

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
  }
}

export class AuthError extends AppError {
  constructor(message: string = "Unauthorized", statusCode: number = 401) {
    super(message, statusCode);
  }
}

// Standardized error response — NEVER expose internal details
export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return Response.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  // Unknown errors — log full detail server-side, return generic to client
  console.error("[ERROR]", error);
  return Response.json(
    { error: "An unexpected error occurred" },
    { status: 500 },
  );
}

// Standard unauthorized response
export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

// Standard forbidden response
export function forbidden() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}
