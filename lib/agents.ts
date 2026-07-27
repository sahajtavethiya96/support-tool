import { and, eq, exists, isNotNull, isNull, not, or } from "drizzle-orm";
import { session as sessionTable, user } from "@/db/schema/auth";
import { db } from "@/lib/db";

const hasSession = exists(
  db
    .select({ id: sessionTable.id })
    .from(sessionTable)
    .where(eq(sessionTable.userId, user.id))
);

// An invitation is outstanding when the user was created by emailing an invite
// (`invitedAt` set) and has never signed in — every sign-in method (password,
// magic link, Google) creates a session row, so "no session ever" means the
// invite was never accepted. Users an admin created with a password directly
// have `invitedAt` null: nothing was ever emailed to them, so they are regular
// users from the moment they're created, not pending invites.
export const isPendingInvite = and(isNotNull(user.invitedAt), not(hasSession));

// Everyone who isn't sitting on an unaccepted invite — i.e. the users who may
// be assigned tickets and who belong in the main Users list.
export const hasAcceptedInvite = or(isNull(user.invitedAt), hasSession);
