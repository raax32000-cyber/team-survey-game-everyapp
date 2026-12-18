import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import { z } from "zod";
import * as rooms from "@/server/rooms";
import { memberFrom } from "@/server/users";

export const createRoom = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => rooms.createRoomInput.parse(data))
  .handler(async ({ data, context }) =>
    rooms.createRoom(
      await memberFrom(context.user),
      data,
      new URL(getRequest().url).origin,
    ),
  );

export const getRoom = createServerFn()
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) =>
    z.object({ code: z.string().max(12) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const info = await rooms.roomInfo(
      await memberFrom(context.user),
      data.code,
    );
    return info
      ? {
          ...info,
          url: `${new URL(getRequest().url).origin}/play/${info.code}`,
        }
      : null;
  });
