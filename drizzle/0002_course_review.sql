CREATE TABLE "specialita_suggerite" (
	"corso" text NOT NULL,
	"specialita" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "specialita_suggerite_corso_specialita_pk" PRIMARY KEY("corso","specialita")
);
--> statement-breakpoint
ALTER TABLE "consegne" ADD COLUMN "reminder_sent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "corsi" ADD COLUMN "principale_candidate" text[];--> statement-breakpoint
ALTER TABLE "corsi" ADD COLUMN "ragazzi_iscritti" numeric;--> statement-breakpoint
ALTER TABLE "mail_queue" ADD COLUMN "destination" text DEFAULT 'domande' NOT NULL;--> statement-breakpoint
ALTER TABLE "momenti" ADD COLUMN "blocco" text DEFAULT 'mattino' NOT NULL;--> statement-breakpoint
ALTER TABLE "corso_quadro" ADD COLUMN "rielaborazione_min" integer;--> statement-breakpoint
ALTER TABLE "corso_quadro" ADD COLUMN "requisiti" jsonb;--> statement-breakpoint
ALTER TABLE "specialita_suggerite" ADD CONSTRAINT "specialita_suggerite_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "specialita_suggerite" ADD CONSTRAINT "specialita_suggerite_specialita_specialita_nome_fk" FOREIGN KEY ("specialita") REFERENCES "public"."specialita"("nome") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consegne" ADD CONSTRAINT "consegne_corso_tipo_unique" UNIQUE("corso","tipo");
--> statement-breakpoint
insert into consegne(corso,tipo,stato,consegnata_il)
select corso,'abstract',case when stato='approvata' then 'ok' else 'consegnata' end,aggiornata_il
from schede where stato in ('approvata','consegnata_app','consegnata_retro')
on conflict (corso,tipo) do nothing;
