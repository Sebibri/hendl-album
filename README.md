# Hendl-Album

Web-App ohne Build-Schritt: `index.html`, `app.css`, `app.js`, `sw.js` (offline), `manifest.webmanifest` (Installation).

Lokal starten: `python3 -m http.server 8793` in diesem Ordner, dann http://localhost:8793 öffnen.

Einträge und Fotos liegen in IndexedDB im jeweiligen Browser. Bewertung: fünf Noten von 0 bis 10 (Kruste, Fleisch, Salat, Dressing, Fleisch-Salat-Verhältnis; ältere Einträge haben die letzte nicht, dort zählt der Schnitt der übrigen vier), der Schnitt geteilt durch 2 ergibt die Haxerl (auf halbe gerundet).

Karte: Leaflet (von unpkg) mit Kartenbildern von OpenStreetMap. Die Lokalsuche fragt Nominatim nur auf Knopfdruck und schickt dabei Name und Ort des Lokals mit.

Nach Änderungen die Versionsnummer in `sw.js` erhöhen.

Online: https://sebibri.github.io/hendl-album/
