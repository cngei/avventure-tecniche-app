// Esempi di domande del livello, uno per corso. Si vedono in grigio nei campi della scheda
// e non vengono salvati: il Maestro scrive le sue. Provengono dal catalogo di esempio.
export const esempiLivello: Record<string, string[]> = {
  ER1: [
    "Sapete condurre un canto o un ban davanti a tutto il Reparto, in autonomia?",
    "Avete già preparato un fuoco di bivacco scrivendo prima la scaletta?",
    "Se un'idea non funziona durante la serata, sapete cambiarla al volo senza fermarvi?",
  ],
  ER2: [
    "Sapete cucinare un piatto completo per tutta la pattuglia, su fornello o su fuoco, senza supervisione?",
    "Sapete calcolare quanto cibo serve per tutta la pattuglia, senza sbagliare di molto?",
    "Sapete preparare un pasto che vada bene anche a chi non può o non vuole mangiare certe cose?",
  ],
  ER3: [
    "Sapete accendere un fuoco in sicurezza con fiammiferi e legna asciutta?",
    "Sapete costruire almeno due tipi di fuoco diversi, per esempio a capanna e a catasta?",
    "Sapete accendere un fuoco anche con il vento o con la legna umida?",
  ],
  ER4: [
    "Sapete montare e smontare la vostra tenda da soli, senza pezzi avanzati?",
    "Sapete scegliere il punto giusto dove piantare la tenda, guardando il terreno?",
    "Sapete sistemare la tenda quando arrivano pioggia o vento, senza rifare tutto da capo?",
  ],
  ER5: [
    "Sapete fare senza guardare un nodo di arresto, uno di giunzione e uno di ancoraggio?",
    "Avete già costruito qualcosa di utile per il campo, come un tavolo o una seduta?",
    "Sapete disegnare il progetto di una costruzione, con misure e materiali, prima di costruirla?",
  ],
  ER6: [
    "Sapete dire cosa vi fa stare bene o male al campo, tra sonno, cibo, acqua e riposo?",
    "Vi accorgete quando uno di voi è a pezzi, anche senza che lo dica?",
    "Avete già provato in pattuglia una pratica per ricaricarvi, come la respirazione o lo stretching?",
  ],
  ER7: [
    "Sapete usare un coltellino in sicurezza, senza farvi male e senza far male agli altri?",
    "Avete già acceso un fuoco senza fiammiferi, per esempio con l'acciarino?",
    "Avete già costruito un oggetto da bivacco con materiali naturali o di recupero?",
  ],
  ER8: [
    "Sapete dire cosa buttate via in un giorno di campo?",
    "Avete già cambiato un'abitudine in pattuglia per sprecare meno, per esempio acqua, plastica o legna?",
    "Sapete misurare quanto consumate (acqua, plastica, legna) prima e dopo un cambiamento, per vedere se è servito?",
  ],
  AV1: [
    "Sapete fare un nodo di arresto, uno di giunzione e uno di ancoraggio, senza guardare?",
    "Sapete fare almeno due legature diverse, per esempio quadra e a treppiede?",
    "Avete già costruito in pattuglia qualcosa più grande di un tavolo, come una torre o un portale?",
  ],
  AV2: [
    "Sapete spiegare con parole vostre cos'è l'Agenda 2030?",
    "Avete già fatto un'attività su un tema come clima, povertà o parità?",
    "Sapete proporre una cosa concreta da fare voi per un problema che vi sta a cuore?",
  ],
  AV3: [
    "Avete già girato un video, con qualunque strumento, anche corto?",
    "Sapete preparare una scaletta del video prima di girare?",
    "Sapete montare un video con tagli, audio e titoli?",
  ],
  AV4: [
    "Sapete chiamare il 112 e dire cosa è successo e dove siete?",
    "Sapete usare la cassetta di pattuglia per fare una fasciatura?",
    "Se qualcuno si fa male, sapete dividervi i compiti senza che nessuno vi dica cosa fare?",
  ],
  AV5: [
    "Sapete accendere in sicurezza un fuoco per cucinare?",
    "Sapete costruire almeno due tipi di fuoco diversi?",
    "Sapete tenere acceso un fuoco per ore, organizzando i turni?",
  ],
  AV6: [
    "Sapete cucinare un piatto completo su fuoco o fornello da campo, senza supporto?",
    "Sapete preparare un menù per tutta la pattuglia con almeno due modi di cottura diversi?",
    "Sapete organizzare la cucina in modo che il pasto arrivi caldo a tutti insieme?",
  ],
  AV7: [
    "Avete già fatto con le mani un oggetto da zero, in legno, cuoio, stoffa o altro?",
    "Sapete usare in sicurezza almeno due attrezzi, per esempio seghetto, lima o forbici da cuoio?",
    "Sapete progettare un oggetto prima di farlo, con disegno e scelta dei materiali?",
  ],
  AV8: [
    "Sapete spiegare le regole di un gioco di squadra a chi non lo conosce?",
    "Avete già organizzato un gioco o un torneo per il Reparto?",
    "Sapete adattare un gioco perché si diverta anche chi è meno sportivo?",
  ],
  CR1: [
    "Sapete orientarvi con carta e bussola, senza telefono?",
    "Avete già fatto un'escursione di una giornata intera con lo zaino?",
    "Sapete preparare in autonomia un'escursione: percorso, tempi e punti dove trovare acqua?",
  ],
  CR2: [
    "Sapete orientarvi in un posto nuovo con una mappa o un'app, senza accompagnamento?",
    "Avete già visitato un museo, un sito storico o un paese sapendo prima cosa cercare?",
    "Sapete organizzare voi una visita, decidendo cosa vedere e quanto tempo dedicarci?",
  ],
  CR3: [
    "Siete già stati su una barca a vela?",
    "Sapete fare almeno tre nodi marinareschi senza guardare?",
    "Avete già tenuto la barra o regolato le vele?",
  ],
  CR4: [
    "Avete già pagaiato su una canoa o un kayak, almeno una volta?",
    "Sapete andare dritti in canoa in due, senza ribaltarvi?",
    "Se la canoa si rovescia, sapete come mettervi in salvo?",
  ],
  CR5: [
    "Siete già entrati in una grotta o in un tunnel naturale, anche turistico?",
    "Sapete camminare al buio con una sola luce frontale?",
    "Avete già passato strisciando un tratto stretto, senza bloccarvi?",
  ],
  CR6: [
    "Avete già fatto un'uscita in acqua mossa, come un fiume o un torrente, anche solo da passeggeri?",
    "Sapete remare a tempo, tutti insieme, quando una persona dà il ritmo?",
    "Se qualcuno cade in acqua dalla barca, sapete come recuperarlo?",
  ],
  CR7: [
    "Avete già fatto un'attività di servizio, per il quartiere o per un'associazione?",
    "Sapete come comportarvi con persone che non conoscete, in un posto che non è il vostro?",
    "Sapete scoprire cosa servirebbe davvero a un quartiere o a un paese, chiedendolo a chi ci vive?",
  ],
  CR8: [
    "Sapete usare in sicurezza martello, sega e carta vetrata?",
    "Avete già costruito qualcosa in legno che regge un peso?",
    "Sapete costruire qualcosa seguendo un disegno con le misure?",
  ],
};
export const esempiGenerici = [
  'Avete già provato questa attività almeno una volta?',
  'Sapete farla da soli, senza che un adulto vi guidi?',
  'Sapete insegnarla o adattarla se qualcosa non funziona?',
];
