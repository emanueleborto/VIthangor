# Versione 2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rimuovere il 2014, aggiungere tema chiaro, ritratto pixel art con travestimenti, «Sali di livello», nome modificabile, catalogo incantesimi 5.5 completo e nuova grafica.

**Architecture:** Le regole restano pure in `src/rules` (testate con Vitest); il ritratto è un modulo puro `src/portrait` (dati a griglia → matrice di colori) più un componente canvas; i temi sono variabili CSS su `:root[data-theme]`. Gli incantesimi non SRD vivono in un file dati separato con soli dati fattuali.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest 3, Playwright (Python) per i test nel browser.

**Spec:** `docs/superpowers/specs/2026-12-21-v2-tema-ritratto-livelli-design.md`

## Global Constraints

- Solo browser, nessun backend/API esterna; `base: './'`; font e immagini inclusi nel progetto.
- Nessun testo protetto da copyright per incantesimi non SRD: solo nome, livello, scuola, tempo, gittata, componenti, durata, concentrazione, rituale, liste di classe, manuale.
- Nessun riferimento a regole 2014 in dati, interfaccia, test, README.
- Tema chiaro predefinito; contrasto testo/fondo ≥ 4.5:1 in entrambi i temi.
- Immagini caricate: lato massimo 512 px, WebP (fallback JPEG), qualità 0.85.
- I personaggi salvati con lo schema 1 devono caricarsi (schema 2 con migrazione).

## Review Focus

1. Personaggio v1 con `legacyVariantId: 'hill-dwarf-2014'`, `subclassId: 'trickery-2014'`, `applyLegacyAsi: true` → si carica come Nano 2024, Dominio dell'Inganno 2024, nessun bonus 2014 (test in Task 1).
2. Foto da telefono di diversi MB → ridotta a ≤512 px e salvata; se LocalStorage è pieno compare un avviso e il personaggio resta intatto (test in Task 5).
3. «Sali di livello» al 20° → pulsante disattivato; con slot già spesi, gli slot spesi restano e quelli nuovi sono disponibili (test in Task 4).
4. Incantesimo non SRD senza testo incollato → si prepara e si lancia normalmente, la scheda mostra «Testo da inserire dal manuale» (test in Task 6).
5. Nome svuotato nella scheda → non si salva un nome vuoto, torna al precedente (test e2e in Task 8).

---

### Task 1: Rimozione del materiale 2014 e schema 2

**Files:**
- Modify: `src/data/rules/species.json`, `src/data/rules/subclasses.json`, `src/types.ts`, `src/rules/engine.ts`, `src/rules/validation.ts`, `src/state/defaults.ts`, `src/state/storage.ts`, componenti builder/scheda che citano legacy, `README.md`
- Test: `src/rules/engine.test.ts`

**Interfaces:**
- Produces: `SCHEMA_VERSION = 2`; `Character` senza `legacyVariantId`, `applyLegacyAsi`, `legacyToolChoice`; `SpeciesData` senza `legacyVariants`; `speciesVariant()` rimosso (usare `speciesById`).

- [ ] Test `migra un personaggio v1 con dati 2014`: `migrateCharacter({...v1, schemaVersion:1, legacyVariantId:'hill-dwarf-2014', applyLegacyAsi:true, subclassId:'trickery-2014'})` → `subclassId === 'trickery-2024'`, nessuna chiave `legacyVariantId`, `abilityScores(c).con.total === pointBuy.con + backgroundAsi.con`.
- [ ] Rimuovi i test sul legacy; esegui `npx vitest run` → il nuovo test fallisce.
- [ ] Implementa: dati senza varianti/sottoclasse 2014, tipi, motore, validazione, UI, migrazione `version < 2`.
- [ ] `npx tsc -b && npx vitest run` → tutto passa; `grep -ri "2014\|legacy" src README.md` → nessun risultato.
- [ ] Commit `rimuove le regole 2014`.

### Task 2: Temi chiaro/scuro

**Files:**
- Create: `src/state/theme.ts`; Modify: `src/index.css`, `src/App.tsx`, `index.html`
- Test: `src/state/theme.test.ts`

**Interfaces:**
- Produces: `type Theme = 'light' | 'dark'`; `loadTheme(storage?: Pick<Storage,'getItem'>): Theme` (predefinito `'light'`); `saveTheme(t: Theme, storage?: Pick<Storage,'setItem'>): void`; chiave `dnd55-character-builder:theme`.

- [ ] Test: `loadTheme` senza valore → `'light'`; valore `'dark'` → `'dark'`; valore non valido → `'light'`; `getItem` che lancia → `'light'`.
- [ ] Implementa; `App` imposta `document.documentElement.dataset.theme`; interruttore con icona sole/luna nella barra in alto.
- [ ] CSS: tutti i colori tramite variabili; blocco `:root[data-theme=dark]` con i valori attuali; `:root` chiaro «pergamena e pietra»; stampa invariata.
- [ ] `npx vitest run` passa; build ok. Commit `tema chiaro predefinito e interruttore`.

### Task 3: Nome modificabile dalla scheda

**Files:** Create `src/components/sheet/EditableName.tsx`; Modify `Sheet.tsx`.

- [ ] Componente: clic sul nome → input; Invio/blur salva se `trim()` non vuoto, Esc annulla; nome vuoto → ripristina il precedente.
- [ ] Verifica nel test e2e del Task 8. Commit `nome modificabile dalla scheda`.

### Task 4: Sali di livello

**Files:**
- Create: `src/rules/levelup.ts`, `src/components/sheet/LevelUpDialog.tsx`
- Modify: `src/components/sheet/Sheet.tsx`
- Test: `src/rules/levelup.test.ts`

**Interfaces:**
- Consumes: `derive(c)`, `levelChoiceLevels`, `ASI_LEVELS`, `EPIC_BOON_LEVEL`, `CLERIC.features`, `activeSubclass`.
- Produces:
  - `interface LevelUpDiff { from: number; to: number; hpGainFixed: number; pbFrom: number; pbTo: number; newFeatures: { id: string; name: string; origin: 'class'|'subclass' }[]; newDomainSpells: string[]; slotsFrom: number[]; slotsTo: number[]; cantripsGain: number; preparedGain: number; channelDivinityFrom: number; channelDivinityTo: number; needs: ('asi'|'epicBoon'|'blessedStrikes'|'subclass'|'cantrip')[] }`
  - `levelUpDiff(c: Character): LevelUpDiff | null` (null al 20°)
  - `interface LevelUpChoices { hpRoll?: number; levelChoice?: LevelChoice; blessedStrikes?: 'divine-strike'|'potent-spellcasting'; subclassId?: string; newCantrips?: string[] }`
  - `applyLevelUp(c: Character, ch: LevelUpChoices): Character` (lancia `Error` con messaggio italiano se manca una scelta richiesta)

- [ ] Test 3→4: `needs` contiene `'asi'` e `'cantrip'`; `cantripsGain === 1`; senza `levelChoice` → errore; con ASI `{wis:2}` → livello 4, `levelChoices['4']` impostato, `hpCurrent` +(5+mod COS).
- [ ] Test 4→5: `pbTo === 3`, `slotsTo` `[4,3,2]`, `newFeatures` include `sear-undead`, `newDomainSpells` `['hypnotic-pattern','nondetection']`, `preparedGain === 2`.
- [ ] Test 6→7: `needs` include `'blessedStrikes'`; 2→3 senza sottoclasse: `needs` include `'subclass'`; al 20° `levelUpDiff` → `null`.
- [ ] Test: con `slotsExpended[0] = 3` il passaggio 4→5 mantiene `slotsExpended[0] === 3`; registro con voce `Sali di livello: 4 → 5`.
- [ ] Implementa le funzioni; `hpRoll` assente → valore fisso; con `hpMethod === 'rolled'` salva il tiro in `hpRolls`.
- [ ] Dialog: riepilogo del diff con icone, scelte richieste, conferma; pulsante «Sali di livello» nella scheda (disattivato al 20°).
- [ ] `npx vitest run` passa. Commit `procedura Sali di livello`.

### Task 5: Ritratto pixel art e caricamento immagine

**Files:**
- Create: `src/portrait/sprites.ts` (dati), `src/portrait/compose.ts`, `src/portrait/image.ts`, `src/components/portrait/PortraitCanvas.tsx`, `src/components/portrait/AppearanceEditor.tsx`
- Modify: `src/types.ts` (`Character.portrait`), `src/state/defaults.ts`, `StepsC.tsx` (sezione Aspetto), `Sheet.tsx`, `TabsB.tsx`, `CharacterManager.tsx`, `PrintSheet.tsx`
- Test: `src/portrait/compose.test.ts`

**Interfaces:**
- Produces:
  - `interface PortraitConfig { skin: string; hair: string; beardStyle: 'braided'|'forked'|'short'|'long'; hairStyle: 'bald'|'topknot'|'mane'|'hood'; eyes: string; outfit: 'robe'|'chain'|'traveler'; outfitColor: string; symbol: boolean; background: 'noxis'|'stone'|'night'; disguise: 'none'|'merchant'|'pilgrim'|'warrior' }`
  - `Character.portrait: { mode: 'pixel'|'upload'; config: PortraitConfig; upload: string | null; disguises: boolean }`
  - `PORTRAIT_SIZE = 64`; `composePortrait(cfg: PortraitConfig): (string|null)[][]` (64×64, null = trasparente)
  - `DEFAULT_BROKK_PORTRAIT: PortraitConfig`
  - `compressImage(file: Blob, maxSide = 512): Promise<string>` (data URL)
  - `portraitToPng(cfg: PortraitConfig, scale: number): string` (data URL)

- [ ] Test: `composePortrait(DEFAULT_BROKK_PORTRAIT)` è 64×64; ogni cella è `null` o colore `#rrggbb`; almeno 25% di celle colorate nella metà inferiore (corpo presente); cambiare `beardStyle` cambia almeno 40 celle; ogni `disguise` dà una matrice diversa dal volto vero; `skin` diverso cambia i pixel della pelle e non quelli dello sfondo.
- [ ] Test `scaleToFit(w,h,max)` (esportata da `image.ts`): 4000×3000,512 → 512×384; 300×200 → invariato.
- [ ] Implementa sprite disegnati a mano per livelli (sfondo, corpo/abito, testa, barba, capelli/cappuccio, occhi, simbolo, travestimenti) con ombreggiatura a 3–4 toni per materiale e palette curata; seguire `anthropic-skills:frontend-design` per la direzione artistica.
- [ ] Editor: anteprima grande, opzioni a pulsanti, «Tira a caso», sfoglia volti («Volto vero» + travestimenti) con effetto di trasformazione, carica immagine, esporta PNG; avviso se il salvataggio fallisce.
- [ ] `npx vitest run` passa; commit `ritratto pixel art con travestimenti e caricamento`.

### Task 6: Catalogo incantesimi 5.5 non SRD

**Files:**
- Create: `src/data/spells/spells-5.5-extra.json`
- Modify: `src/data/index.ts`, `src/data/rules/subclasses.json` (incantesimi di Dominio), `src/components/shared.tsx` (`SpellDetail`), `src/components/spells/SpellPreparation.tsx`, `SpellsTab.tsx`
- Test: `src/data/spells.test.ts`

**Interfaces:**
- Produces: campo `book?: string` e `textRequired?: boolean` in `SpellData`; `SPELLS` include gli extra; testo utente in `c.customTexts['spell:' + id]`.

- [ ] Ricerca web: lista del Chierico del Manuale del Giocatore 2024 e incantesimi per Chierico dei manuali 5.5 usciti finora; per ognuno i dati fattuali e la fonte.
- [ ] Test: ogni extra ha `level`, `school`, `castingTime`, `range`, `components`, `duration`, `book`, `textRequired: true`, descrizione vuota; nessun id duplicato con l'SRD; `circle-of-power` e `power-word-fortify` presenti con `classes` che include `cleric`.
- [ ] Test (Review Focus 4): un extra preparato produce `castOptions` con slot e `castSpell` riuscito.
- [ ] Implementa; nell'interfaccia etichetta del manuale e campo «Testo del manuale».
- [ ] Commit `catalogo incantesimi 5.5 con testo da manuale`.

### Task 7: Nuova grafica (logo, emblemi di sezione, rifinitura UX)

**Files:**
- Create: `src/components/art/Emblems.tsx` (SVG originali: logo app, emblema di Noxis, un emblema per ogni sezione e passaggio)
- Modify: `src/index.css`, `App.tsx`, `Builder.tsx`, `Sheet.tsx`, schede e passaggi

- [ ] Carica `anthropic-skills:frontend-design`; definisci direzione (tipografia Cinzel/Alegreya, «pergamena e pietra» chiaro, «ardesia e argento» scuro).
- [ ] Logo e emblemi SVG; intestazioni di sezione con emblema e fascia illustrata; equipaggiamento con icone per categoria.
- [ ] Revisione con `design:design-critique`, testi con `design:ux-copy`, `design:accessibility-review` sui contrasti; applica le correzioni.
- [ ] Screenshot desktop e 390 px in entrambi i temi. Commit `nuova grafica`.

### Task 8: Verifica finale e consegna

- [ ] Aggiorna `qa/e2e.py`: tema, rinomina (inclusa Review Focus 5), Sali di livello 3→5, ritratto (generato e caricato), incantesimo extra; nessun errore in console.
- [ ] `npx tsc -b && npx oxlint src && npx vitest run && npx vite build` → tutto verde.
- [ ] Aggiorna README; aggiorna l'artifact di anteprima; zip del progetto. Commit `v2`.
