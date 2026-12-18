import { isAdmin, type EveryAppUser } from "@every-app/sdk/server";
import { db } from "@/db";
import { users } from "@/db/schema";

export interface Member {
  id: string;
  orgId: string;
  email: string;
  admin: boolean;
}

/** The app's record of the signed-in member, created on first sight. */
export async function memberFrom(user: EveryAppUser): Promise<Member> {
  await db
    .insert(users)
    .values({ id: user.id, orgId: user.orgId, email: user.email })
    .onConflictDoUpdate({ target: users.id, set: { email: user.email } });
  return {
    id: user.id,
    orgId: user.orgId,
    email: user.email,
    admin: isAdmin(user),
  };
}
