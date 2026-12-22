-- Storico delle modifiche ai numeri del campo (pannello amministratore).
CREATE TABLE "numeri_storico" (
	"id" serial PRIMARY KEY NOT NULL,
	"quando" timestamp with time zone DEFAULT now() NOT NULL,
	"autore" uuid,
	"prima" jsonb NOT NULL,
	"dopo" jsonb NOT NULL,
	"corsi_aggiornati" integer DEFAULT 0 NOT NULL,
	"corsi_congelati" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "numeri_storico" ADD CONSTRAINT "numeri_storico_autore_profili_user_id_fk" FOREIGN KEY ("autore") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;
