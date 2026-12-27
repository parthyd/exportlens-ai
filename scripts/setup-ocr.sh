#!/bin/sh
set -eu
.venv/bin/python -m pip install --only-binary=:all: tesserocr==2.13.0
mkdir -p .data/tessdata
model=$(mktemp .data/tessdata/model.XXXXXX)
trap 'rm -f "$model"' EXIT
curl -fsSL https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata -o "$model"
echo "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2  $model" | shasum -a 256 -c -
mv "$model" .data/tessdata/eng.traineddata
