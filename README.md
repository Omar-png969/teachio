# teachIO

Schulplattform: Schultag, Kurse, Verwaltung, Office-Werkzeuge und KI-Akademie.

- `js/core.js` Daten, Navigation, Bausteine
- `js/schultag.js`, `js/lernen.js`, `js/office.js`, `js/verwaltung.js` Apps
- `js/akademie.js` Kursinhalte
- `js/demo.js` erfundene Demo-Schule (nur im Browser), `js/live.js` echte Datenbank
- `tools/server.ps1` lokaler Testserver auf http://localhost:8123

Zugriffsrechte liegen in der Datenbank (Row Level Security, Supabase-Migrationen).
