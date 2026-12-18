# NYBORG.EXE – SYSTEM LOCKDOWN

Et statisk, browserbaseret geocaching-escape room af Geo_Miki. Projektet er selvstændigt og ændrer ikke NIMTOFTE.EXE. Det kræver ingen backend, login, build-værktøjer eller eksterne biblioteker.

## GitHub Pages

1. Læg projektets filer i roden af et nyt GitHub-repository.
2. Åbn repositoryets **Settings → Pages**.
3. Vælg **Deploy from a branch**, vælg den ønskede branch og `/ (root)`, og gem.
4. Åbn den GitHub Pages-URL, GitHub viser.

Alle interne stier er relative. Ved lokal test skal mappen serveres over HTTP, eksempelvis med `python3 -m http.server 8000`; ES-moduler virker ikke på alle browsere via `file://`.

## Tilpasning

Redigér `config.js` for at ændre projektnavn, undertitel, udvikler, finalkoordinater, Travel Bug-kode eller Geocaching Trackables-link. Værdierne vises kun i spillets relevante belønning, efter at missionen er gennemført.

GitHub Pages er klientbaseret: oplysninger indlejret i `config.js` kan læses af enhver, der inspicerer den publicerede side eller kildekoden. Dette projekt skjuler dem derfor kun fra spillets brugergrænseflade indtil korrekt gennemførelse; det er ikke krypteret serverhemmelighed.

## Spillerens data

Fremskridt gemmes i browserens `localStorage` under den særskilte nøgle `nyborg-exe-system-lockdown-v1`. Opgaver, hints, netværk, matrix, kodeforsøg, easter eggs, lyd og belønningsstatus bevares ved genindlæsning. **FULL RESET** kræver bekræftelse og sletter NYBORG.EXE-data i den aktuelle browser. Browserens private tilstand, oprydning eller en anden enhed kan gøre lokal lagring utilgængelig.

## Terminalkommandoer

Skriv `help` i den fælles terminal for at se systemkommandoer. `start` starter eller fortsætter missionen; `mission 1` til `mission 5`, `next` og `back` navigerer til tilgængelige lag. `hint` viser næste hint, `unlock <svar>` indsender adgangskoder, og `gps` henter koordinater efter alle fem lag er gennemført. `reset` starter en bekræftet fuld nulstilling; svar `YES` for at nulstille alt eller `NO` for at beholde fremskridtene. De individuelle `RESET THIS TASK`-knapper nulstiller kun den pågældende opgave. Easter eggs indtastes også i den samme terminal, men deres kommandoer vises ikke af `help`. GPS Failure-easter-egget aktiveres med `satellite`; ældre fund gemmes og migreres automatisk. `clear` rydder kun terminalens synlige historik.

## Filer

- `index.html`, `style.css`, `game.js`: spillets grænseflade og logik.
- `puzzles.js`, `eastereggs.js`: gåder, hints og bonusmission.
- `config.js`: ejerens redigerbare indstillinger.
- `cache-description.html`: HTML-forslag, der kan kopieres til cachebeskrivelsen.
