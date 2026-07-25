import { eq, exists } from "drizzle-orm";
import { session as sessionTable, user } from "@/db/schema/auth";
import { db } from "@/lib/db";

// Users who have never signed in (invite still outstanding) shouldn't be
// assignable to tickets — every sign-in method (password, magic link,
// Google) creates a session row, so "no session ever" is the same signal
// used to detect pending invitations on the admin Users page.
export const hasAcceptedInvite = exists(
  db
    .select({ id: sessionTable.id })
    .from(sessionTable)
    .where(eq(sessionTable.userId, user.id))
);
