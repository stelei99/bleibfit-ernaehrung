# Bleibfit Nutri

Offlinefähige Ernährungs-PWA im Farbschema von bleibfit.it (vormals Bleibfit Ernährung).

## Funktionen
- Ernährungstagebuch und frei konfigurierbare Mahlzeiten
- Lebensmittel, Favoriten, eigene Rezepte und Portionsplanung
- Lokale Barcodesuche und Produktabruf über Open Food Facts (online)
- Tagespläne und Soll-Ist-Vergleich, Kopieren ganzer Tage oder Mahlzeiten, Schutz vor doppelter Planübernahme
- Einheitliche Suche im Tagebuch mit Portionswahl für Rezepte und Direktübernahme in Tagebuch oder Plan
- CSV-/Excel-Lebensmittelimport und CSV-/JSON-Planimport
- JSON-Backup mit Prüfung vor Wiederherstellung, lokale Sicherungen und dezente Exporterinnerung
- Lokale Speicherung; offline nach erstem erfolgreichen Laden (Excel-Importmodul und Online-Suche benötigen Internet)

## Daten
Die bisherige localStorage-Kennung bleibt unverändert. Ab Version 54 werden Nährwerte von Tagebucheinträgen und Plänen separat gespeichert. Bestehende Einträge werden einmalig mit den aktuell vorhandenen Nährwerten ergänzt; frühere, bereits überschriebene Werte lassen sich nicht rekonstruieren. Mengenänderungen verwenden weiterhin dieselben Nährwerte. Rezepte selbst werden aus den aktuellen Zutaten berechnet.

Regelmäßig externe JSON-Backups erstellen. Browserdaten löschen entfernt lokale Einträge; bei einer separat installierten Android-APK ist ein Export und Import erforderlich. Importierte Nährwerte vor Verwendung prüfen. Keine Cloud-Synchronisierung.

## Veröffentlichung
GitHub: Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save.

## Regressionstests
`node tests/nutri-regression.cjs` prüft mit synthetischen Testdaten die Migration, Wiederherstellung, Nährwert-Snapshots, Planübernahme, Barcode- und CSV-Import, Speicherfehler sowie einen Tagesablauf mit fünf Mahlzeiten, Portionsänderungen und Plankopien. Die Tests simulieren DOM und Browser-Speicher; echte Kamera-, Offline- und Android-WebView-Tests sind separat erforderlich.
