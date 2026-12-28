# Versione 2 — Tema chiaro, ritratto pixel art, Sali di livello, catalogo incantesimi 5.5, nuova grafica

Data: 2026-12-21 · Progetto: `dnd55-character-builder` (React + TypeScript + Vite, solo client, GitHub Pages)

## Intento

L'utente gioca Brokk Noxferro (nano Chierico del Dominio dell'Inganno, campagna con regole 2024, partenza al 3° livello) e vuole una scheda che usi davvero al tavolo. Dopo la prima versione chiede:

- nessun richiamo alle regole 2014;
- una **modalità chiara**, più leggibile e «meno da sonno» del tema scuro;
- una sezione **Aspetto** con un **ritratto in pixel art** del personaggio: «un nano che usa l'inganno per cambiare aspetto»;
- far **crescere** il personaggio fino al 5° livello e oltre;
- poter **cambiare il nome**;
- **tutti gli incantesimi 5.5** disponibili finora, anche da manuali diversi dal Manuale del Giocatore e dalla Guida del DM;
- interfaccia rifatta con le skill di UI/UX: **logo** e **visual d'impatto** per ogni sezione (equipaggiamento incluso).

Le scelte tecniche e grafiche sono state lasciate a Claude («il resto scegli tu con le skill apposite»).

## Obiettivi

1. Rimozione completa del materiale 2014: sottorazze legacy (Colline, Montagne), Dominio dell'Inganno 2014, interruttore «incrementi razziali 2014», badge e testi «legacy». La migrazione dei personaggi salvati deve ripulire i campi relativi (es. `legacyVariantId`, `subclassId: 'trickery-2014'`) senza perdere il resto.
2. Due temi, **chiaro (predefinito)** e scuro, con interruttore sempre visibile e scelta ricordata. Il chiaro è «pergamena e pietra»: fondo avorio caldo, inchiostro scuro, accenti viola e argento, contrasto AA.
3. Sezione **Aspetto** (nel builder e nella scheda):
   - **ritratto pixel art generato nell'app**, componibile (pelle, barba e capelli con forma e colore, occhi, armatura/abito, simbolo di Noxis, sfondo);
   - tema «inganno»: il ritratto ha **volti/travestimenti alternativi** («maschere» di Brokk: es. mercante, pellegrino, guerriero) che si sfogliano, più un effetto di trasformazione; il volto «vero» resta il predefinito;
   - in alternativa **caricamento di un'immagine** dell'utente (ridotta e compressa nel browser, salvata sul dispositivo);
   - esportazione del ritratto come PNG (download o appunti nell'anteprima incorporata);
   - il ritratto compare nell'intestazione della scheda, nella lista personaggi e nella stampa.
4. **Sali di livello** dalla scheda: procedura guidata che, per il livello successivo, mostra cosa cambia (PF con tiro o valore fisso, bonus di competenza, nuove capacità di classe e di Dominio, slot, trucchetti e preparati in più, incantesimi di Dominio sbloccati) e chiede solo le scelte nuove (Aumento dei Punteggi o talento al 4°/8°/…, Colpi Benedetti al 7°, nuovo trucchetto al 4° e al 10°). I PF attuali crescono dello stesso valore. Funziona fino al 20°, verificato in particolare 3→4→5.
5. **Nome modificabile** direttamente dalla scheda (clic sul nome), oltre che nel builder.
6. **Catalogo incantesimi 5.5 completo per il personaggio**: lista del Chierico del Manuale del Giocatore 2024, incantesimi del Dominio dell'Inganno 2024, e incantesimi per Chierico dei manuali 5.5 usciti finora (es. Heroes of Faerûn), verificati con ricerca web. Per ogni incantesimo non presente nell'SRD: dati ufficiali (nome, livello, scuola, tempo, gittata, componenti, durata, concentrazione, rituale, manuale di origine) e **testo da incollare dal manuale** (campo per personaggio); etichetta del manuale ben visibile. Nessun testo protetto da copyright viene riprodotto.
7. **Nuova grafica** guidata dalle skill di design: logo/emblema dell'app, emblema di Noxis, illustrazione o icona d'impatto per ogni sezione (Panoramica, Caratteristiche, Combattimento, Abilità, Incantesimi, Capacità, Inventario, Background e storia, Note, Registro) e per i passaggi del builder; gerarchia, spaziature e testi rivisti; accessibilità AA.

## Non-obiettivi

- Altre classi o specie; multiclasse.
- Generazione di immagini con IA o servizi esterni (vietati dal vincolo «solo client, nessun servizio»).
- Animazioni elaborate del ritratto oltre a un effetto di trasformazione leggero.

## Anti-obiettivi (sarebbe un fallimento anche se «funziona»)

- Un ritratto che sembra un segnaposto generico o «disegnato dal codice» in modo grossolano: deve leggersi come un nano, con carattere, ombreggiatura e una palette curata.
- Riprodurre testi degli incantesimi non SRD.
- Perdere i personaggi già salvati con la versione 1.
- Il tema chiaro come semplice inversione dei colori: deve essere progettato.

## Vincoli

- Solo browser, nessun backend, nessuna API esterna; GitHub Pages con `base: './'`.
- Font e immagini inclusi nel progetto (nessun CDN a runtime).
- Le immagini caricate stanno nel LocalStorage: vanno ridimensionate (lato max ~512 px, WebP/JPEG) per non saturarlo; avviso se il salvataggio fallisce.
- Licenza: SRD 5.2.1 CC-BY-4.0 con attribuzione; il resto solo dati fattuali.

## Approcci considerati

**Ritratto**
- A. *Generatore a livelli in pixel art* (griglia ~64×64 disegnata a mano in dati, livelli combinabili, palette per pelle/capelli/armatura, varianti di travestimento) renderizzato su canvas con `image-rendering: pixelated`. **Scelto**: componibile, offline, coerente con il tema dell'inganno (più volti), esportabile.
- B. Un unico ritratto fisso disegnato a mano: più semplice ma non personalizzabile e senza travestimenti.
- C. Solo caricamento di un'immagine: non risponde a «generare».
- Il caricamento (C) resta come opzione accanto ad A.

**Salire di livello**
- A. *Procedura guidata nella scheda*, che riusa le regole già testate del motore (`derive`) confrontando livello attuale e successivo. **Scelto**.
- B. Solo il selettore di livello nel builder (com'è oggi): poco chiaro al tavolo.

**Temi**
- A. *Variabili CSS per tema* su `:root[data-theme]`, valori progettati per il chiaro e lo scuro. **Scelto**.
- B. Filtro/inversione automatica: risultato scadente.

**Catalogo incantesimi non SRD**
- A. *Voci con soli dati fattuali + testo incollato dall'utente*, separate in un file `spells-5.5-extra.json` con campo `book`. **Scelto** (unica via lecita).
- B. Riassunti in parole proprie per ogni incantesimo: rischio di inesattezze e di avvicinarsi troppo ai testi originali.

## Decisioni di Claude (l'utente può correggerle)

- Tema chiaro predefinito; la scelta viene ricordata per dispositivo.
- Il ritratto predefinito di Brokk: nano barbuto, barba scura con trecce, occhi ambra, veste del culto di Noxis con simbolo (cerchio spezzato / clessidra), tre travestimenti sfogliabili.
- Il nome si modifica con un clic sul titolo della scheda.
- Gli incantesimi «extra» compaiono nella preparazione con l'etichetta del manuale; il pulsante Lancia funziona come per gli altri (slot, concentrazione, registro).
- Il materiale 2014 viene eliminato dai dati, dall'interfaccia, dai test e dal README.

## Lasciato al builder

- Composizione esatta dei livelli del ritratto e palette, purché rispettino gli anti-obiettivi.
- Forma del logo e delle illustrazioni di sezione (SVG originali, nessun marchio altrui).
- Struttura interna dei componenti della procedura «Sali di livello».
