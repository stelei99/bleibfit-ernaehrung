# Bleibfit Ernährung

Offlinefähige Ernährungs-PWA im Farbschema von bleibfit.it.

## Funktionen
- Ernährungstagebuch, fünf Mahlzeiten
- Lebensmittel und eigene Rezepte
- Barcode-Produktabruf über Open Food Facts (online)
- Tagespläne und Soll-Ist-Vergleich
- CSV/JSON-Planimport und JSON-Backup
- Lokale Datenspeicherung, offline nach erstem erfolgreichen Laden

## Veröffentlichung
GitHub: Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save.

## Hinweise
Alle Ernährungsdaten liegen im lokalen Browser-Speicher (localStorage). Regelmäßig JSON-Backups erstellen. Browserdaten löschen entfernt lokale Einträge. Keine Cloud-Synchronisierung. Importierte Nährwerte vor Verwendung prüfen. CSV-Import erwartet Semikolon-getrennte Zeilen mit Datum;Mahlzeit;Lebensmittel;Gramm und bereits angelegte Lebensmittel. PDF/XLSX-Import ist noch nicht implementiert.
