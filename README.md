# Merit-Order-Spiel

Simulationsspiel zum deutschen Strommarkt. Gaspreis, CO₂-Preis und Verbrauch verstellen, Kraftwerke und Speicher bauen und sehen, wie sich der Börsenstrompreis bis 2035 entwickelt. Alles rechnet im Browser, Stunde für Stunde.

## Starten

```
npx http-server .
```

Danach die angezeigte Adresse öffnen. Direkt per Doppelklick auf `index.html` geht es nicht, weil der Browser `data.json` dann nicht laden darf.

## Dateien

| Datei | Inhalt |
|---|---|
| `model.js` | Merit-Order-Modell für ein Jahr: Grenzkosten, Preisbildung, Speicher, Austausch mit Nachbarn |
| `world.js` | Echte Jahre 2025 und 2026, Fortschreibung bis 2035 (`PATH` enthält alle Annahmen) |
| `app.js`, `index.html`, `style.css` | Spiel und Oberfläche |
| `data.json` | Echte Stundenwerte, gepackt |
| `map.js` | Umrisse der Bundesländer |
| `tools/` | Daten laden und packen, Modell einstellen (`fit.js`) und prüfen (`check.js`) |

## Genauigkeit

Trefferquote = 1 − Summe der Abweichungen / Summe der echten Preise.

| | Stunde | Tag | Woche | Monat |
|---|---|---|---|---|
| 2025 | 84,9 % | 91,2 % | 95,4 % | 96,3 % |
| 2026 (bis 22.12.) | 85,5 % | 89,5 % | 92,3 % | 93,5 % |

Über beide Jahre: 90,2 % der Tagespreise, 89,8 % in den Prüfwochen, die nicht zum Einstellen benutzt wurden. Nachrechnen: `node tools/check.js`.

Echte Preise gehen nicht in die Rechnung ein, sie dienten nur zum Einstellen der Parameter in `model.js`.

## Daten neu aufbauen

Im Ordner `tools`: `bash laden.sh`, dann `1_deutschland.py`, `2_nachbarn.py` und `3_packen.py` (Python mit numpy). `3_packen.py` schreibt `calib.json` und `data.json` nach `tools`, `data.json` danach in den Hauptordner verschieben. Die täglichen Gaspreise (`rohdaten/gas2026.csv`, je Zeile Wochenbeginn und Schlusskurse) liegen aus Lizenzgründen nicht bei.

## Quellen

- Energy-Charts, Fraunhofer ISE, und SMARD, Bundesnetzagentur (CC BY 4.0)
- Karte: @svg-maps/germany, Victor Cazanave (CC BY 4.0), Koordinaten gerundet
- Studien und weitere Quellen: im Spiel verlinkt
