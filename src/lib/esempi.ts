// Esempi concreti, uno per corso, per i campi di «Il corso» (scelta, output, inclusione, SDG, attività
// per il Reparto). Si vedono in grigio o nei testi di aiuto e non vengono salvati: il Maestro scrive i suoi.
// Se un corso non c'è, si usano gli esempi generici in fondo.
export type Esempio = {
  output: string;
  scelta: { cosa: string; a: string; b: string };
  modi: string;
  sdg: string;
  att: { titolo: string; obiettivi: string; materiali: string };
};

export const esempiCorso: Record<string, Esempio> = {
  ER1: {
    output: 'Un fuoco di bivacco scritto dalla pattuglia, con scene, canti e tempi, pronto da riaccendere in Reparto',
    scelta: {
      cosa: 'di cosa parlerà la serata (un momento vero del sottocampo o una storia inventata)',
      a: 'Se sceglie un momento vero del sottocampo: le scene nascono da cose successe e serve intervistare i compagni',
      b: 'Se sceglie una storia inventata: servono personaggi e costumi, e si prova di più la parte recitata',
    },
    modi: 'chi non vuole recitare cura la scenografia e il tempo di scena, chi ama il palco conduce i canti',
    sdg: 'SDG 11 (comunità sostenibili): la serata racconta il sottocampo e lo fa sentire più unito',
    att: {
      titolo: 'La serata di animazione del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: condurre un canto davanti a tutti; scrivere la scaletta prima di accendere il fuoco',
      materiali: 'legna per il fuoco di bivacco, un telo, qualche costume di fortuna. Si trova in Reparto',
    },
  },
  ER2: {
    output: 'Un menù deciso dalla pattuglia e due ricette provate, scritte nel quaderno di pattuglia',
    scelta: {
      cosa: 'che menù cucinare (uno veloce con poca legna o uno più elaborato con tempi lunghi)',
      a: 'Se sceglie il menù veloce: si lavora sul fuoco corto e sui tempi di cottura, e si prova una ricetta in più',
      b: 'Se sceglie il menù elaborato: servono i turni in cucina e la conservazione degli ingredienti, con una ricetta sola',
    },
    modi: 'chi non ama stare ai fornelli calcola le quantità e scrive il menù, chi cucina tiene il tempo di cottura',
    sdg: 'SDG 12 (consumo e produzione responsabili): il menù usa solo quello che c’è e gli avanzi diventano il pasto dopo',
    att: {
      titolo: 'La cena del Reparto con quello che c’è',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: cucinare un piatto per tutti con un solo fuoco; calcolare le quantità senza sprecare',
      materiali: 'pentole, legna, ingredienti per 12 persone, un quaderno. Si trova in Reparto o si porta da casa',
    },
  },
  ER3: {
    output: 'Una scheda dei fuochi provati dalla pattuglia, con quando usare ciascuno',
    scelta: {
      cosa: 'quale fuoco costruire con la legna bagnata (a capanna per accendere in fretta o a catasta per durare)',
      a: 'Se sceglie la capanna: si prova ad accendere con il vento e si misura quanto ci mette a prendere',
      b: 'Se sceglie la catasta: si misura quanto dura la brace e ci si cucina sopra',
    },
    modi: 'chi parla meno tiene il tempo e annota quanto dura ogni fuoco, chi ha più esperienza insegna la tecnica agli altri',
    sdg: 'SDG 15 (vita sulla terra): si usa poca legna, raccolta solo da terra, e si spegne senza lasciare tracce',
    att: {
      titolo: 'La serata dei fuochi del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: accendere il fuoco con un solo fiammifero; capire perché la legna si dispone così',
      materiali: 'legna secca, 3 fiammiferi a testa, un telo. Si trova in Reparto',
    },
  },
  ER4: {
    output: 'La pianta del sottocampo ridisegnata e la lista delle migliorie fatte dalla pattuglia',
    scelta: {
      cosa: 'come organizzare il loro angolo (tutto vicino alle tende o con una zona comune più lontana)',
      a: 'Se sceglie tutto vicino alle tende: si lavora su riordino e scolo dell’acqua, e la cucina si sposta vicino',
      b: 'Se sceglie la zona comune lontana: servono percorsi segnati e un riparo dal sole, con più teli',
    },
    modi: 'chi disegna bene fa la pianta, chi è forte sposta i pesi, chi ama parlare presenta la scelta agli altri',
    sdg: 'SDG 13 (lotta al cambiamento climatico): l’angolo ha ombra e riparo naturali, senza consumare altro',
    att: {
      titolo: 'La sistemazione dell’angolo di sottocampo del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: leggere il terreno prima di montare le tende; migliorare un angolo con quello che c’è',
      materiali: 'teli, picchetti, corda, un metro. Si trova in Reparto',
    },
  },
  ER5: {
    output: 'Una costruzione che funziona per l’angolo di sottocampo, con il suo progetto',
    scelta: {
      cosa: 'cosa costruire per l’angolo (un tavolo o una copertura)',
      a: 'Se sceglie il tavolo: servono legature quadre e una prova di portata con le gavette piene',
      b: 'Se sceglie la copertura: servono legature a treppiede e una prova con il telo bagnato',
    },
    modi: 'chi disegna fa il progetto in scala, chi parla meno tiene le misure, chi è più forte alza i pali',
    sdg: 'SDG 12 (consumo e produzione responsabili): si costruisce con legno raccolto e riusato, senza comprare niente',
    att: {
      titolo: 'Un tavolo in due ore: la costruzione del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: fare una legatura quadra senza aiuto; progettare prima di costruire',
      materiali: 'pali, corda, un metro, guanti. Si trova in Reparto',
    },
  },
  ER6: {
    output: 'Un patto di pattuglia sul benessere, scritto dai ragazzi',
    scelta: {
      cosa: 'su quale abitudine fare il patto (dormire meglio o gestire la stanchezza e il caldo)',
      a: 'Se sceglie dormire meglio: si lavora su rumore, orari e sistemazione della tenda, e si scrivono tre regole',
      b: 'Se sceglie stanchezza e caldo: si lavora su acqua, pause e ritmo, e si scrivono tre regole',
    },
    modi: 'chi parla meno scrive il patto su un cartellone, chi ama parlare lo presenta agli altri',
    sdg: 'SDG 3 (salute e benessere): il patto si usa davvero per tutto il resto del campo',
    att: {
      titolo: 'La serata del benessere in Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: provare tre piccole abitudini che fanno stare meglio; scrivere un patto del Reparto',
      materiali: 'un cartellone, pennarelli, tisane con piante del posto. Si trova in Reparto',
    },
  },
  ER7: {
    output: 'Un piccolo kit o un attrezzo da bivacco costruito dalla pattuglia con quello che ha trovato',
    scelta: {
      cosa: 'che oggetto costruire (un attrezzo per cucinare o un kit per accendere il fuoco)',
      a: 'Se sceglie l’attrezzo da cucina: si lavora il legno con il coltello e ci si cucina davvero',
      b: 'Se sceglie il kit per il fuoco: si prepara l’esca e si prova con l’acciarino, sotto controllo',
    },
    modi: 'chi lavora bene il legno intaglia, chi non ama gli attrezzi prepara l’esca o scrive le istruzioni',
    sdg: 'SDG 12 (consumo e produzione responsabili): ogni oggetto nasce da materiali trovati e niente viene sprecato',
    att: {
      titolo: 'Una serata da trappeur in Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: accendere il fuoco con l’acciarino; costruire un oggetto con quello che si trova',
      materiali: 'acciarino, coltelli, legno secco, corda. Si trova in Reparto',
    },
  },
  ER8: {
    output: 'Tre azioni per ridurre l’impatto, scelte dalla pattuglia, da portare in Reparto',
    scelta: {
      cosa: 'da quale impatto partire (i rifiuti o l’acqua)',
      a: 'Se sceglie i rifiuti: si pesa quello che si butta in un giorno e si prova la differenziata',
      b: 'Se sceglie l’acqua: si misura quanta se ne usa in un giorno e si prova a ridurla',
    },
    modi: 'chi misura fa il rilevatore, chi disegna fa il grafico, chi parla volentieri presenta i numeri agli altri',
    sdg: 'SDG 12 (consumo e produzione responsabili): la pattuglia misura quello che butta e lo dimezza in un giorno',
    att: {
      titolo: 'Il giorno a impatto zero del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: misurare quanto spreca il Reparto in un giorno; scegliere tre cose da cambiare',
      materiali: 'una bilancia, sacchi, un cartellone per i numeri. Si trova in Reparto',
    },
  },
  AV1: {
    output: 'Il progetto della catapulta e le misure che hanno funzionato, scritti dalla pattuglia',
    scelta: {
      cosa: 'come migliorare la catapulta (più gittata o più precisione)',
      a: 'Se sceglie la gittata: si allunga il braccio e si misura fin dove arriva a ogni tiro',
      b: 'Se sceglie la precisione: si ferma il braccio e si prova a colpire lo stesso bersaglio dieci volte',
    },
    modi: 'chi disegna fa il progetto, chi misura segna i tiri, chi parla meno tiene il bersaglio e annota i risultati',
    sdg: 'SDG 9 (industria, innovazione e infrastrutture): si prova, si misura, si migliora e si racconta cosa è cambiato',
    att: {
      titolo: 'La sfida delle catapulte del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: progettare prima di costruire; provare e misurare cosa cambia',
      materiali: 'pali, corda, un secchio di palline, un metro. Si trova in Reparto',
    },
  },
  AV2: {
    output: 'Un’idea di azione globale scelta dalla pattuglia, pronta da proporre al Reparto',
    scelta: {
      cosa: 'su quale problema del mondo concentrare l’azione (l’acqua o i rifiuti)',
      a: 'Se sceglie l’acqua: la sfida riguarda come ridurre i consumi e si cerca un gesto che il Reparto può fare',
      b: 'Se sceglie i rifiuti: la sfida riguarda cosa si butta e si prova a ridurlo e a riusarlo',
    },
    modi: 'chi parla meno prepara i dati e i cartelloni, chi ama discutere porta la proposta davanti alle altre pattuglie',
    sdg: 'SDG 6 (acqua pulita e servizi igienico-sanitari): l’idea scelta è un gesto vero che il Reparto può fare al campo',
    att: {
      titolo: 'La sfida globale del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: capire un problema del mondo con numeri veri; decidere insieme un’azione che il Reparto può fare',
      materiali: 'cartelloni, pennarelli, dati stampati, un cronometro. Si trova in Reparto',
    },
  },
  AV3: {
    output: 'Un video di 3-5 minuti girato e montato dalla pattuglia',
    scelta: {
      cosa: 'di cosa parla il video (un momento del campo o una storia inventata)',
      a: 'Se sceglie un momento del campo: si fanno interviste e riprese dal vero, con una sceneggiatura più corta',
      b: 'Se sceglie una storia inventata: servono sceneggiatura e storyboard, e si ripetono le riprese',
    },
    modi: 'chi sta davanti fa l’attore, chi preferisce non apparire gira, monta o scrive la sceneggiatura',
    sdg: 'SDG 4 (istruzione di qualità): il video racconta una cosa imparata in modo che un altro Reparto possa rifarla',
    att: {
      titolo: 'La serata di cinema del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: scrivere uno storyboard prima di girare; girare e montare un video di un minuto',
      materiali: 'uno smartphone, un appoggio per tenerlo fermo, un programma di montaggio gratuito. Si trova in Reparto',
    },
  },
  AV4: {
    output: 'La cassetta di pattuglia controllata e una scheda di intervento scritta dalla pattuglia',
    scelta: {
      cosa: 'quale situazione provare per prima (una ferita o una distorsione)',
      a: 'Se sceglie la ferita: si prova a pulire e medicare con la cassetta e con materiali di fortuna',
      b: 'Se sceglie la distorsione: si prova la fasciatura e come muovere un compagno, e si decide quando chiamare aiuto',
    },
    modi: 'chi non vuole fare il soccorritore fa l’infortunato o chiama aiuto con la scheda, chi è sicuro guida l’intervento',
    sdg: 'SDG 3 (salute e benessere): la pattuglia sa cosa fare e controlla la cassetta prima di ogni uscita',
    att: {
      titolo: 'Se qualcuno si fa male: la prova del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: controllare una cassetta di pattuglia; saper dire quando si chiama aiuto',
      materiali: 'una cassetta di pronto soccorso, garze, bende, un triangolo. Si trova in Reparto',
    },
  },
  AV5: {
    output: 'Una scheda dei fuochi per usi diversi, scritta dalla pattuglia',
    scelta: {
      cosa: 'con quale legna provare i fuochi (legna dura o legna tenera)',
      a: 'Se sceglie la legna dura: si prova il fuoco per cucinare e si misura quanto dura la brace',
      b: 'Se sceglie la legna tenera: si prova il fuoco per scaldarsi e si misura quanto ci mette ad accendersi',
    },
    modi: 'chi parla meno tiene i tempi e scrive la scheda, chi ha più esperienza spiega come si dispone la legna',
    sdg: 'SDG 15 (vita sulla terra): la pattuglia sceglie la legna più adatta e spegne il fuoco senza lasciare tracce',
    att: {
      titolo: 'La serata dei fuochi del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: scegliere il fuoco giusto per cucinare e per scaldarsi; spegnere senza lasciare tracce',
      materiali: 'legna di tipi diversi, fiammiferi, un secchio d’acqua, un telo. Si trova in Reparto',
    },
  },
  AV6: {
    output: 'Un pasto condiviso e le ricette da portare a casa, scritte dalla pattuglia',
    scelta: {
      cosa: 'come cuocere il piatto principale (sul fuoco o nel forno da campo)',
      a: 'Se sceglie il fuoco: si lavora sul controllo della fiamma e sul tempo di cottura',
      b: 'Se sceglie il forno da campo: serve preparare la brace in anticipo e cambia l’ordine dei piatti',
    },
    modi: 'chi non ama cucinare apparecchia e scrive le ricette, chi cucina guida la cottura e spiega i passaggi',
    sdg: 'SDG 12 (consumo e produzione responsabili): il pasto si fa con quello che c’è e si pesa quanto si butta',
    att: {
      titolo: 'La cena dei ragazzi del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: cucinare un piatto per tutti con due tecniche diverse; scrivere la ricetta perché si possa rifare',
      materiali: 'pentole, legna, ingredienti per 12 persone, un quaderno. Si trova in Reparto o si porta da casa',
    },
  },
  AV7: {
    output: 'Un oggetto in metallo per la pattuglia, fatto dalle loro mani e finito in sicurezza',
    scelta: {
      cosa: 'che oggetto fare (un portachiavi o un gancio per l’attrezzatura)',
      a: 'Se sceglie il portachiavi: è un pezzo piccolo e serve cura nella limatura e nella finitura',
      b: 'Se sceglie il gancio: servono misure precise e una prova di tenuta con un peso',
    },
    modi: 'chi ama la precisione lima e rifinisce, chi preferisce non usare gli attrezzi disegna il modello e controlla le misure',
    sdg: 'SDG 12 (consumo e produzione responsabili): si usa metallo di recupero e non si spreca niente',
    att: {
      titolo: 'La bottega del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: usare la lima e le forbici in sicurezza; fare un oggetto dal disegno alla finitura',
      materiali: 'lamierini, lime, guanti, occhiali. Si trova in Reparto o in ferramenta',
    },
  },
  AV8: {
    output: 'Tre giochi nuovi inventati dalla pattuglia, con le regole scritte, da proporre al Reparto',
    scelta: {
      cosa: 'se il gioco sarà cooperativo o competitivo',
      a: 'Se sceglie cooperativo: si inventano regole per cui si vince tutti insieme o nessuno',
      b: 'Se sceglie competitivo: servono regole che evitino i litigi e un arbitro scelto dalla pattuglia',
    },
    modi: 'chi non ama correre fa l’arbitro o tiene il punteggio, chi ama muoversi guida il gioco',
    sdg: 'SDG 16 (pace, giustizia e istituzioni solide): le regole sono giuste per tutti e l’arbitro sa decidere',
    att: {
      titolo: 'La serata dei giochi inventati dal Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: provare tre giochi nuovi; fare l’arbitro in modo giusto',
      materiali: 'una palla, dei coni, due corde, un fischietto. Si trova in Reparto',
    },
  },
  CR1: {
    output: 'Un piccolo reportage dell’esplorazione, con foto e appunti, da presentare al Reparto',
    scelta: {
      cosa: 'cosa osservare e documentare durante l’hike (gli animali e le tracce o le piante)',
      a: 'Se sceglie gli animali: si cercano le tracce e si fotografa senza disturbare',
      b: 'Se sceglie le piante: si guardano e si riconoscono con la guida, senza raccogliere niente',
    },
    modi: 'chi disegna bene fa gli schizzi, chi preferisce non scrivere fotografa, chi ha più esperienza guida con la mappa',
    sdg: 'SDG 15 (vita sulla terra): si osserva senza raccogliere né disturbare e si lascia il posto come l’abbiamo trovato',
    att: {
      titolo: 'La passeggiata del Reparto: leggi la natura',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: leggere una mappa e seguire un sentiero; osservare e documentare l’ambiente',
      materiali: 'una mappa, una bussola, un telefono per le foto, una guida alle piante. Si trova in Reparto',
    },
  },
  CR2: {
    output: 'Una tradizione locale rielaborata dalla pattuglia e pronta da far rivivere in Reparto',
    scelta: {
      cosa: 'quale tradizione del posto far diventare vostra (una canzone o un mestiere)',
      a: 'Se sceglie la canzone: si impara e poi si adatta con parole della pattuglia',
      b: 'Se sceglie il mestiere: si intervista chi lo fa e si prova a rifare un gesto semplice',
    },
    modi: 'chi parla volentieri intervista le persone del posto, chi preferisce non parlare registra e scrive gli appunti',
    sdg: 'SDG 11 (comunità sostenibili): una tradizione del posto viene raccontata e non si perde',
    att: {
      titolo: 'La serata della tradizione del posto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: conoscere una tradizione locale e rifarla; raccontarla a chi non c’era',
      materiali: 'un quaderno, un registratore, i materiali della tradizione scelta. Si trova sul posto o in Reparto',
    },
  },
  CR3: {
    output: 'Il diario di bordo della pattuglia, scritto dopo la giornata in barca',
    scelta: {
      cosa: 'quale rotta fare tra due già valutate dall’istruttore (più lunga o più vicina alla costa)',
      a: 'Se sceglie la rotta lunga: si naviga di più e si impara a leggere il vento in un tratto',
      b: 'Se sceglie quella vicina alla costa: si fanno più manovre e una virata in più',
    },
    modi: 'chi non ama stare al timone legge il vento e scrive il diario, chi è sicuro tiene la rotta con l’istruttore',
    sdg: 'SDG 14 (vita sott’acqua): in barca non si butta niente in mare e si raccoglie quello che si trova',
    att: {
      titolo: 'La giornata di vela raccontata al Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: capire da dove viene il vento; conoscere i nomi delle manovre',
      materiali: 'un diario, un cartellone, un modellino di barca. Si trova in Reparto',
    },
  },
  CR4: {
    output: 'Un gioco o un’attività in acqua inventata dalla pattuglia, da proporre in Reparto',
    scelta: {
      cosa: 'quale gioco in acqua inventare (una staffetta o un percorso a ostacoli)',
      a: 'Se sceglie la staffetta: si prova a passare un oggetto da canoa a canoa e si fissano le regole di sicurezza',
      b: 'Se sceglie il percorso a ostacoli: servono boe e regole di precedenza, e si misura il tempo',
    },
    modi: 'chi è meno sicuro in acqua segna le boe e tiene il fischietto, chi è più sicuro guida il percorso con l’istruttore',
    sdg: 'SDG 14 (vita sott’acqua): si pagaia senza disturbare chi vive nell’acqua e si raccoglie ciò che si trova',
    att: {
      titolo: 'Il gioco in acqua del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: conoscere le manovre base; inventare un gioco sicuro',
      materiali: 'boe, un fischietto, giubbotti di salvataggio. Si trova nella base nautica',
    },
  },
  CR5: {
    output: 'Una mappa o un racconto dell’esplorazione, fatti dalla pattuglia dopo la grotta',
    scelta: {
      cosa: 'come raccontare la grotta (con una mappa o con un racconto)',
      a: 'Se sceglie la mappa: si misura con la guida e si disegnano le sale e i passaggi',
      b: 'Se sceglie il racconto: si scrive cosa si è visto e sentito, e ognuno scrive un pezzo',
    },
    modi: 'ognuno ha un ruolo: chi tiene i tempi, chi rileva le misure, chi guida il gruppo con l’esperto, chi custodisce l’attrezzatura',
    sdg: 'SDG 15 (vita sulla terra): in grotta non si tocca e non si porta via niente',
    att: {
      titolo: 'La serata della grotta del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: capire come ci si muove al buio; rispettare un luogo fragile',
      materiali: 'una torcia frontale, un telo scuro, un cartellone. Si trova in Reparto',
    },
  },
  CR6: {
    output: 'Una breve restituzione sul lavoro di equipaggio, preparata dalla pattuglia',
    scelta: {
      cosa: 'come dividere i ruoli sul gommone (chi dà il ritmo e chi guarda avanti)',
      a: 'Se il ritmo lo dà il più esperto: si prova a remare insieme e si parla di fiducia',
      b: 'Se i ruoli ruotano: si cambia posto a metà discesa e si parla di come ci si sente',
    },
    modi: 'chi parla meno dà il ritmo con un gesto o un fischio, chi ama parlare ripete i comandi della guida',
    sdg: 'SDG 6 (acqua pulita e servizi igienico-sanitari): non si lascia niente nel fiume e si ascolta cosa dice la guida',
    att: {
      titolo: 'Remare insieme: l’attività del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: capire cosa vuol dire remare insieme; dare un compito vero a ognuno',
      materiali: 'una corda lunga, dei remi di legno o delle scope, un cronometro. Si trova in Reparto',
    },
  },
  CR7: {
    output: 'Qualcosa di utile lasciato al territorio e una storia da raccontare, preparati dalla pattuglia',
    scelta: {
      cosa: 'quale lavoro fare per il territorio (pulire un sentiero o sistemare uno spazio comune)',
      a: 'Se sceglie il sentiero: si pulisce con attrezzi e guanti e si segna il percorso',
      b: 'Se sceglie lo spazio comune: si parla con chi lo usa e si decide cosa serve davvero',
    },
    modi: 'chi parla volentieri intervista le persone del posto, chi preferisce lavorare con le mani sistema, qualcuno fotografa il prima e il dopo',
    sdg: 'SDG 11 (comunità sostenibili): qualcosa di utile resta alla comunità che ci ospita',
    att: {
      titolo: 'Un’ora di servizio del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: fare qualcosa di utile per il posto in cui siamo; raccontare cosa è cambiato',
      materiali: 'guanti, sacchi, attrezzi da giardino. Si trova in Reparto o dal Comune',
    },
  },
  CR8: {
    output: 'Una zattera costruita dalla pattuglia, provata in acqua e pronta da far navigare con il Reparto',
    scelta: {
      cosa: 'come costruire la zattera (con bidoni o con tronchi legati)',
      a: 'Se sceglie i bidoni: si fa il progetto con le misure e si calcola quanto peso reggono',
      b: 'Se sceglie i tronchi: si lega con i nodi giusti e si prova il galleggiamento prima di salirci',
    },
    modi: 'chi misura bene controlla il progetto, chi è più forte regge i pezzi, chi parla meno disegna, qualcuno tiene il registro delle prove',
    sdg: 'SDG 12 (consumo e produzione responsabili): si usano materiali di recupero e si dà una seconda vita a ciò che altrimenti si butta',
    att: {
      titolo: 'La zattera del Reparto',
      obiettivi: 'Due o tre obiettivi concreti. Per esempio: progettare con le misure prima di costruire; provare il galleggiamento in sicurezza',
      materiali: 'bidoni o tronchi, corde, pioli. Si trova in Reparto',
    },
  },
};

// Per un corso senza esempi propri.
export const esempiGenerici: Esempio = {
  output: 'una scaletta di fuoco di bivacco scritta dalla pattuglia, con canti e tempi, pronta da riusare in Reparto',
  scelta: {
    cosa: 'se il ponte sarà alto o basso',
    a: 'Se sceglie il ponte alto: servono due legature in più e una prova di carico',
    b: 'Se sceglie il ponte basso: si passa subito alla prova di portata',
  },
  modi: 'chi preferisce non parlare disegna la mappa del percorso mentre gli altri la raccontano',
  sdg: 'la pattuglia cucina con quello che c’è e non spreca niente',
  att: {
    titolo: 'La serata dei fuochi del Reparto',
    obiettivi: 'Due o tre obiettivi concreti. Per esempio: accendere il fuoco con un solo fiammifero; capire perché la legna si dispone così',
    materiali: 'legna secca, 3 fiammiferi a testa, un telo. Si trova in Reparto',
  },
};
