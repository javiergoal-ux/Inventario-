CREATE TABLE "login_attempts" (
	"email" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL
);
