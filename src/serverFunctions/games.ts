import { createServerFn } from "@tanstack/react-start";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import { z } from "zod";
import * as games from "@/server/games";
import { memberFrom } from "@/server/users";

export const getGames = createServerFn()
  .middleware([ensureUserMiddleware])
  .handler(async ({ context }) =>
    games.listGames(await memberFrom(context.user)),
  );

export const getGame = createServerFn()
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) =>
    z.object({ id: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data, context }) =>
    games.getGame(await memberFrom(context.user), data.id),
  );
