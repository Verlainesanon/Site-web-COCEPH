#!/usr/bin/env bash
# Prepare la police de titres : sous-ensemble francais/creole, axe optique fige,
# graisse laissee variable. Resultat mesure : 33 Ko.
# Prerequis : python -m pip install fonttools brotli
set -euo pipefail

TMP="$(mktemp -d)"
SORTIE="public/fonts/bricolage-var.woff2"
CSS="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&display=swap"
AGENT="Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Safari/537.36"

# 1. Recuperer le sous-ensemble latin
URL="$(curl -s -H "User-Agent: $AGENT" "$CSS" | grep -o 'https://[^)]*\.woff2' | tail -1)"
curl -s -o "$TMP/brut.woff2" "$URL"

# 2. Reduire au jeu de caracteres francais / creole haitien
python -m fontTools.subset "$TMP/brut.woff2" \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+0160-0161,U+0178,U+017D-017E,U+0192,U+02C6,U+02DC,U+2013-2014,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2122" \
  --layout-features="kern,liga,calt,ccmp,mark,mkmk" \
  --flavor=woff2 --output-file="$TMP/reduit.woff2"

# 3. Figer l'axe optique, garder la graisse variable
python -m fontTools.varLib.instancer "$TMP/reduit.woff2" opsz=32 --output="$TMP/fige.ttf"
python -m fontTools.subset "$TMP/fige.ttf" --unicodes="*" \
  --layout-features="kern,liga,calt,ccmp,mark,mkmk" \
  --flavor=woff2 --output-file="$SORTIE"

echo "Ecrit $SORTIE : $(du -k "$SORTIE" | cut -f1) Ko"
rm -rf "$TMP"
