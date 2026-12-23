#!/bin/bash
cd "$(dirname "$0")" && (cd film && npx vite build --config vite.config.ts 2>&1 | grep -iE "error|built") && rm -rf stills && node shoot.cjs stills $1 stills && ./sheet.sh stills ${2:-5} sheet1.jpg
