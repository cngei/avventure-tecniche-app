ALTER TABLE "profili" ADD COLUMN "keycloak_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Local administrators must authenticate again and prove membership in ADMIN_AT27.
DELETE FROM sessions WHERE user_id IN (SELECT user_id FROM profili WHERE ruolo = 'admin');
--> statement-breakpoint
UPDATE profili SET ruolo = NULL, approvato = false, approvato_il = NULL WHERE ruolo = 'admin';
--> statement-breakpoint
ALTER TABLE "profili" ADD CONSTRAINT "local_role" CHECK (ruolo <> 'admin');
