/** Error cuyo mensaje se puede mostrar tal cual a la persona usuaria. */
export class AppError extends Error {}

/** Código de error de PostgreSQL; Drizzle guarda el error original en `cause`. */
export function pgCode(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  return pgCode(error.cause);
}

export const UNIQUE_VIOLATION = "23505";
