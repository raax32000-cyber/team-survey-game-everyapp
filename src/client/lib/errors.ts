/** A readable message from a failed server call. */
export function messageOf(error: unknown): string {
  if (error instanceof Error) {
    try {
      const issues = JSON.parse(error.message) as { message?: string }[];
      if (Array.isArray(issues) && issues[0]?.message) return issues[0].message;
    } catch {
      // Not a validation error.
    }
    return error.message;
  }
  return "Something went wrong.";
}
