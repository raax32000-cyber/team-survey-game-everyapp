import { createServerFn } from "@tanstack/react-start";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import * as practice from "@/server/practice";
import { memberFrom } from "@/server/users";

export const getPractice = createServerFn()
  .middleware([ensureUserMiddleware])
  .handler(async ({ context }) =>
    practice.getPractice(await memberFrom(context.user)),
  );

export const practiceAction = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => practice.practiceInput.parse(data))
  .handler(async ({ data, context }) =>
    practice.practiceAction(await memberFrom(context.user), data),
  );
