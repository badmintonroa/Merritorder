#!/usr/bin/env bash
# Lädt die Rohdaten von Energy-Charts (CC BY 4.0) nach tools/rohdaten. Aufruf im Ordner tools: bash laden.sh
set -euo pipefail
mkdir -p rohdaten; A=https://api.energy-charts.info
hole(){ for i in 1 2 3 4; do curl -fsS -m 90 -o "rohdaten/$2" "$A/$1" && break || sleep $((i*6)); done; sleep 2; }
for y in 2025 2026; do e=$y-12-31; [ $y = 2026 ] && e=2026-12-22; r="start=$y-01-01&end=$e"
  hole "price?bzn=DE-LU&$r" p$y.json; hole "public_power?country=de&$r" g$y.json; hole "cbet?country=de&$r" x$y.json
  for c in fr nl at ch pl be cz dk; do hole "public_power?country=$c&$r" c_${c}_$y.json; done; done
hole "installed_power?country=de&time_step=monthly" inst.json
