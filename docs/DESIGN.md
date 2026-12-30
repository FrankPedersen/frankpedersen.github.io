# Designskabelon for www.kontraktbridge.dk

Gælder alle fire repoer (Forside, Konventionstræner, Fordelingstræneren og Post Mortem). Nye og ændrede sider følger den. Er en afvigelse nødvendig, spørges Frank først. Kilden er `docs/DESIGN.md` i `frankpedersen.github.io`; de andre repoer har en kopi.

## Farver og mål

Alle fælles farver, skrifter, afstande, hjørner og sidehovedets størrelse står i **`assets/tokens.css`** i Forside. Kopierne står i `Konventionstræner/assets/`, `Fordelingstræneren/src/` og `Postmortem/src/`. En ændring laves i kilden og kopieres ud med `node tools/tjek_tokens.mjs --skriv`; uden `--skriv` tjekkes, at kopierne er ens. En side skriver ikke en fælles farve som tal, men bruger variablen.

| Rolle | Variabel | Værdi |
| --- | --- | --- |
| Sidens baggrund | `--sg-canvas-soft` | #f2f3f4 |
| Kort og felter | `--sg-canvas` | #ffffff |
| Tekst og mørke flader | `--sg-ink` | #1a1a1a |
| Sekundær tekst | `--sg-body` | #4a4a4a |
| Skillelinjer | `--sg-hairline` | sort 12 % |
| Accent (primærknap) | `--sg-primary` | #ff9f4a |
| Valgt flade | `--sg-primary-pale` | #fff1e3 |
| Lille overtitel | `--sg-eyebrow` | #8f4c0a |
| Bridgebordet | `--sg-table` | #1f5c4a |
| ♥ og ♦ | `--suit-red` | #c62828 |

Fordelingstræneren og Post Mortem har desuden egne variabler i `styles.css`. De fælles peger på `tokens.css`, og værdierne til mørk tilstand står samme sted.

## Afstande

Al luft (`padding`, `margin` og `gap`) tages fra skalaen, så siderne får samme rytme.

| Variabel | Værdi | Bruges til |
| --- | --- | --- |
| `--sg-space-xxs` | 2 px | finjustering, fx mellem linjerne i en hånd |
| `--sg-space-xs` | 4 px | mellem ikon og tekst, luft i mærker |
| `--sg-space-sm` | 8 px | mellem elementer i samme gruppe |
| `--sg-space-md` | 12 px | luft i knapper og felter |
| `--sg-space-lg` | 16 px | mellem felter og afsnit, sidemargen på mobil |
| `--sg-space-xl` | 24 px | luft i kort og mellem kort |
| `--sg-space-2xl` | 32 px | mellem grupper af kort |
| `--sg-space-3xl` | 48 px | mellem sidens hovedafsnit |

- Afstanden inden for en gruppe er altid mindre end afstanden til den næste gruppe.
- En ny fil har ingen løse px-afstande og ingen fælles farve som tal. `node tools/tjek_design.mjs` fejler i CI, hvis en fil får flere løse værdier end i `tools/design-loft.json`. Når der er ryddet op, sænkes loftet med `--skriv`; det kan ikke hæves med scriptet.
- 0 og 1 px er tilladt. `topbjaelke.css` er undtaget, fordi den også bruges på sider uden `tokens.css`.

## Sidebredder

Siderne har to faste bredder på pc (Franks valg 30. december 2026). Begge har 24 px sidemargen, så titlen begynder ét af to steder.

| Variabel | Værdi | Bruges til |
| --- | --- | --- |
| `--sg-side-bred` | 1200 px | forsider, oversigter, trænere, værktøjer, Om mig og Scoring |
| `--sg-side-laese` | 880 px | artikler, notater, konventionskort, Bridgeordbog, Post Mortems startside og 404-siden |

- På sider med `assets/site.css` er `.wrap` bred, og `.wrap laese` er en læseside.
- Sidefoden er altid bred, og topbjælken går over hele skærmen.
- Under 1000 px bestemmer skærmen bredden. Sidemargenen er 16 px på mobil.
- Undtagelser: Systembyggeren (1280 px) og systembeskrivelserne med sidemenu.

## Skrift

- Manrope 800 til overskrifter, Inter 400 og 600 til tekst. Skrifterne er selvhostede.
- Brødtekst 16 px; små forklaringer 14 px. Intet under 11 px.

## Sidehovedet

- Sidens titel er en `h1` på **40 px fra 600 px og 30 px under**, linjehøjde 1,1 (`--sg-h1-size`, `--sg-h1-line`).
- Over titlen kan stå en lille overtitel, under den en eller to linjer i `--sg-body`.
- En ⓘ står lige efter titlen, og et niveaumærke står til højre.
- Undtaget: forsidens store velkomstfelt og spørgsmål og resultater inde i en session.

## Topbjælke, menu og sidefod

Ens på alle sider. Under 600 px viser brødkrummen kun sidens eget navn ved logoet; forælderen skjules (menuen og sidens egne tilbagelinks fører videre). Kilden er `tools/topbjaelke.json`, `assets/topbjaelke.css` og `assets/topbjaelke.js` i Forside (`node tools/tjek_topbjaelke.mjs`). Listen over menupunkter står kun dér.

Sidefoden er ens på alle sider: logo, "Om mig og kontakt", fire grupper efter emne og ©-linjen. Under 1000 px er grupperne foldet sammen og åbnes med et tryk på mindst 44 px; fra 1000 px står de åbne som kolonner. Alle links er mindst 44 px høje ved alle bredder. Kilden er `assets/footer.js` i Forside; Konventionstræner har en kopi, og Fordelingstræner og Post Mortem har samme markup i React med `ui/fold.ts`.

## Knapper, kort og felter

- Handlingsknapper er ens overalt: mindst 48 px høje (44 px for små), 24 px hjørner (`--sg-radius-xl`) og 24 px luft i siderne. Svarvalg, taster og felter har 12 px hjørner, så et svar ikke ligner en handling.
- Primærknappen er orange med mørk tekst, og der er højst én pr. kort. Sekundære handlinger er en knap med kant eller et tekstlink.
- Kort har hjørner på 24 px (`--sg-radius-xl`), felter 12 px (`--sg-radius-md`), chips og piller er helt runde.
- Et kort har højst én ⓘ, i kortets overskriftslinje og aldrig ved siden af en knap eller inde i et link.
- Kortoverskrifter skrives med almindelige bogstaver.

## Hænder og bord

Et bord med flere hænder bygges som Spilplan-mockuppen (Claude Design, "Spilplan – mockup"; kopi i `Fordelingstræneren/docs/specs/design/spilplan/`). Franks valg 22. december 2026.

- **Placering:** Nord øverst, Syd nederst, Vest til venstre og Øst til højre om et grønt felt (`--sg-table`) med N, S, V og Ø. Nord og Syd må gå over hele bredden.
- **Navne:** Verdenshjørnet står over hånden ved Nord, Vest og Øst og **under** hånden ved Syd, eventuelt med rolle og hp ("Syd · dig"; i Farvebehandling og forsidens øvelse "Syd · hånden"). Vises hp, står de på linjen under verdenshjørnet ved alle fire hænder ("Syd", derunder "11 hp · spilfører"; Franks ønske 28. december 2026).
- **Hånden:** fire linjer i rækkefølgen ♠ ♥ ♦ ♣. Linjerne er venstrestillet, så farvetegnene flugter, også hos Øst. Navnet begynder ved farvetegnene, og hos Vest og Øst er navn og hånd tilsammen midtstillet på pladsen.
- **Symmetri:** Nords og Syds navne og hænder begynder alle på samme lodrette linje, og de to udgør én blok, der står midt over feltet. Feltet står midt på bordet, og Vest og Øst har lige brede pladser på hver side af det. Franks valg 28. december 2026.
- **Midten:** bogstaverne og eventuelt kontrakt, udspil, stikket eller de kort, der mangler.
- **Mobil:** samme opstilling; intet når ud over kortet ved 320 px.
- Et bord med kun én farve skriver hånden på én linje. En enkelt hånd uden bord er ikke omfattet.
- Alle fire farver vises i hver hånd; en tom farve står som en streg.
- Kun ♥ og ♦ er røde. To steder bruger en lysere rød, fordi den normale ikke kan læses: `#ff6b6b` i den sorte topbjælke og `#ffb4b4` i Post Mortems grønne kompas. Store pyntetegn er undtaget.
- Opgavetekster begynder med stort bogstav.

## Meldeforløb

- Højst fire meldinger pr. linje; den femte står under den første. Skemaer med verdenshjørner har kolonnerne V, N, Ø, S.

## Bevægelse

Franks valg 23. december 2026. Bevægelse viser, hvad der sker, og må aldrig koste ventetid.

- **Meldinger** kommer én ad gangen, **kort** glider ind på bordet, et **færdigt stik** samles mod vinderen, **facit** folder sig ud, et rigtigt svar pulser, og et forkert ryster kort. **Forsidens kort** løfter sig ved musen og giver efter ved tryk.
- Kun `transform`, `opacity` og `clip-path`, så intet flytter sig i layoutet. Højst 0,5 sekund pr. bevægelse (det samlede stik 0,8 sekund med ophold).
- Knapper virker, mens bevægelsen kører. Ingen løkker, ingen bevægelse ved rulning og ingen baggrunde i bevægelse.
- Alle regler står i `@media (prefers-reduced-motion:no-preference)` ([WCAG 2.3.3](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions)). Selve bevægelserne (`kb-…`) står i `assets/tokens.css`.

## Layout og tilgængelighed

- Siderne måles ved 320, 390, 768 og 1280 px uden vandret rulning.
- Nye sider skifter layout ved 600 px (tablet) og 1000 px (pc). `@media` kan ikke læse variabler, så tallene skrives direkte.
- Trykflader er mindst 44 × 44 px ([WCAG 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html); niveau AA kræver 24 × 24).
- Fokus er tydeligt (`:focus-visible`).
- `node tools/tjek_maal.mjs` måler siderne i en browser og fejler i CI ved vandret rulning, trykflader under 44 × 44 px og ♥ eller ♦, der ikke er røde. Kendte steder står i `tools/maal-loft.json`, der kun kan blive kortere. Links midt i en sætning er undtaget.

## Undtagelsen: bogen Planen der vinder

`viden/planen-der-vinder.html` i Konventionstræner beholder bogens udseende (Franks valg 30. december 2026): egen skrift med seriffer, titelblad, egne farver og pyntede ♥ og ♦ på titelbladet. Reglerne er samlet under `.bog` i sidens eget stilark og bruges ikke på andre sider.

Resten følger skabelonen: topbjælke, menu og sidefod er de fælles, ♥ og ♦ i teksten er røde, og målene for vandret rulning, trykflader og fokus gælder også her.

## Endnu ikke besluttet

Mørk tilstand på alle sider eller ingen. Indtil da følges den færdige naboside i samme spor.

## Baggrund

Navigationens opbygning, adresserne og accepttestene står i `SPEC-navigation-og-layout.md` (færdig 8. december 2026). Ved uoverensstemmelse om udseendet gælder denne fil.
