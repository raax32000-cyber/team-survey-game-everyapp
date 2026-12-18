import { getEveryAppUser } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { memberFrom, type Member } from "./users";

/** Runs an API handler for the signed-in member and answers in JSON. */
export async function api(
  request: Request,
  work: (member: Member) => Promise<unknown>,
  status = 200,
): Promise<Response> {
  const user = await getEveryAppUser(request, env);
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });
  try {
    const body = await work(await memberFrom(user));
    return Response.json(body, { status });
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: error.issues[0]?.message ?? "Invalid input",
          issues: error.issues,
        },
        { status: 400 },
      );
    }
    throw error;
  }
}

export async function jsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "Send a JSON body.");
  }
}

export function query(request: Request) {
  return Object.fromEntries(
    [...new URL(request.url).searchParams].filter(([, v]) => v !== ""),
  );
}
