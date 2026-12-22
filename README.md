# teachIO

Schulplattform: Schultag, Kurse, Verwaltung, Office-Werkzeuge und KI-Akademie.

- `js/core.js` Daten, Navigation, Bausteine
- `js/schultag.js`, `js/lernen.js`, `js/office.js`, `js/verwaltung.js` Apps
- `js/akademie.js` Kursinhalte
- `js/bild.js` App-Symbole und Kursbilder, `js/leiste.js` Menüband und Zoom, `js/vorlagen.js` Dokumentvorlagen und Foliendesigns
- `js/icons.js` Werkzeugsymbole aus [Phosphor Icons](https://github.com/phosphor-icons/core), MIT-Lizenz, Copyright (c) 2020 Phosphor Icons
- `js/demo.js` erfundene Demo-Schule (nur im Browser), `js/live.js` echte Datenbank
- `tools/server.ps1` lokaler Testserver auf http://localhost:8123

Zugriffsrechte liegen in der Datenbank (Row Level Security, Supabase-Migrationen).
