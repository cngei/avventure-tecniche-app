CREATE TABLE "voti" (
	"domanda" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "voti_domanda_user_id_pk" PRIMARY KEY("domanda","user_id")
);
--> statement-breakpoint
ALTER TABLE "voti" ADD CONSTRAINT "voti_domanda_domande_id_fk" FOREIGN KEY ("domanda") REFERENCES "public"."domande"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voti" ADD CONSTRAINT "voti_user_id_profili_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;