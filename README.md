# Merit-Order-Spiel

Simulationsspiel zum deutschen Strommarkt. Gaspreis, CO₂-Preis und Verbrauch verstellen, in Gruppen von Kraftwerken und Speichern investieren und sehen, was sich lohnt und wie sich der Börsenstrompreis bis 2035 entwickelt. Alles rechnet im Browser, Stunde für Stunde.

## Starten

```
npx http-server .
```

Danach die angezeigte Adresse öffnen. Direkt per Doppelklick auf `index.html` geht es nicht, weil der Browser `data.json` dann nicht laden darf.

## Dateien

| Datei | Inhalt |
|---|---|
| `model.js` | Merit-Order-Modell für ein Jahr: Grenzkosten, Preisbildung, Speicher, Austausch mit Nachbarn |
| `world.js` | Echte Jahre 2025 und 2026, Fortschreibung bis 2035 (`PATHS` enthält beide Ausbaupfade) |
| `app.js`, `index.html`, `style.css` | Spiel und Oberfläche |
| `data.json` | Echte Stundenwerte, gepackt |
| `map.js` | Umrisse der Bundesländer |
| `tools/` | Daten laden und packen, Modell einstellen (`fit.js`) und prüfen (`check.js`) |

## Genauigkeit

Trefferquote = 1 − Summe der Abweichungen / Summe der echten Preise.

| | Stunde | Tag | Woche | Monat |
|---|---|---|---|---|
| 2025 | 84,8 % | 90,8 % | 94,8 % | 95,8 % |
| 2026 (bis 22.12.) | 84,6 % | 89,5 % | 92,2 % | 93,0 % |

Über beide Jahre: 90,0 % der Tagespreise, 89,6 % in den Prüfwochen, die nicht zum Einstellen benutzt wurden. Nachrechnen: `node tools/check.js`.

Mittlerer Abstand zwischen billigster und teuerster Stunde am Tag: 2025 echt 124 €, Modell 111 €; 2026 echt 156 €, Modell 152 €.

Echte Preise gehen nicht in die Rechnung ein, sie dienten nur zum Einstellen der Parameter in `model.js`.

## Ausbaupfade ab 2027

| | Trend | Ausbauziele erreicht |
|---|---|---|
| Wind an Land, Solar | Prognose der Netzbetreiber (Okt. 2026), nach 2031 fortgeschrieben | gesetzliche Ziele (EEG) |
| Wind auf See | Projektliste der Deutschen WindGuard | bis 2031 wie Trend, dann 40 GW bis 2035 |
| Großbatterien, neue Gaskraftwerke, Steinkohle | Bundesnetzagentur 2026, Trendszenario | Bundesnetzagentur 2026, Planszenario |
| Verbrauch | McKinsey-Trend (635 TWh im Jahr 2035) | Trendszenario der Bundesnetzagentur (730 TWh) |

Braunkohle folgt den Stilllegungsterminen je Block (Umweltbundesamt), CO₂- und Gaspreis der Bundesnetzagentur, Gas bis 2029 dem Terminmarkt. Zwischenjahre sind geschätzt. Eigene Annahmen: die Speicherdauer der Batterien (2 bis 3 Stunden), je ein Viertel des neuen Verbrauchs pausiert bei hohen Preisen oder verschiebt sich, flexible Industrie kostet 0,3 Mrd. € je GW. Die Links stehen im Spiel unter „Ausbau“ und „Quellen“.

## Investitionsgruppen

Erneuerbare, Speicher und Flexibilität, Gaskraftwerke, Kernkraft und ein Mix (`GR` in `app.js`). Für jede Gruppe rechnet das Spiel ein ganzes Jahr mit 10 Mrd. € mehr. Nutzen = günstigerer Einkauf aller Verbraucher minus der Zuschuss, den die Anlagen neben ihren Markterlösen brauchen.

## Daten neu aufbauen

Im Ordner `tools`: `bash laden.sh`, dann `1_deutschland.py`, `2_nachbarn.py` und `3_packen.py` (Python mit numpy). `3_packen.py` schreibt `calib.json` und `data.json` nach `tools`, `data.json` danach in den Hauptordner verschieben. Die täglichen Gaspreise (`rohdaten/gas2026.csv`, je Zeile Wochenbeginn und Schlusskurse) liegen aus Lizenzgründen nicht bei.

## Quellen

- Energy-Charts, Fraunhofer ISE, und SMARD, Bundesnetzagentur (CC BY 4.0)
- Karte: @svg-maps/germany, Victor Cazanave (CC BY 4.0), Koordinaten gerundet
- Studien und weitere Quellen: im Spiel verlinkt
