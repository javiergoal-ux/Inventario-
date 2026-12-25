ALTER TABLE "login_attempts" RENAME COLUMN "email" TO "key";--> statement-breakpoint
UPDATE "login_attempts" SET "key" = 'correo:' || "key";
