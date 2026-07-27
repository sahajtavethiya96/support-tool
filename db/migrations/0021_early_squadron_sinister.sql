ALTER TABLE "user" ADD COLUMN "invited_at" timestamp with time zone;--> statement-breakpoint
-- Backfill: before this column existed, "pending invitation" was inferred from
-- "no session row ever". That wrongly caught users an admin created with a
-- password directly. Best available signal for a genuine outstanding invite on
-- existing rows: never signed in AND has no password (credential) account.
UPDATE "user" SET "invited_at" = "created_at"
WHERE NOT EXISTS (
  SELECT 1 FROM "session" WHERE "session"."user_id" = "user"."id"
)
AND NOT EXISTS (
  SELECT 1 FROM "account"
  WHERE "account"."user_id" = "user"."id"
    AND "account"."provider_id" = 'credential'
);
