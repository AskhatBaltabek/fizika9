#!/bin/sh
# Сайтты Cloudflare-ге жариялау: тек сайт файлдарын dist/ ішіне көшіреміз (setup.sql, .git т.б. кірмейді)
set -e
cd "$(dirname "$0")"
export WRANGLER_HIDE_BANNER=true
rm -rf dist && mkdir dist
cp -r *.html css js dist/
# Браузер ескі js/css-ті кэштен алмауы үшін әр жариялауға нұсқа белгісін қосамыз: app.js → app.js?v=…
V=$(date +%s)
sed -i -E "s#(src|href)=\"(js|css)/([^\"?]+)\"#\1=\"\2/\3?v=$V\"#g" dist/*.html

# 1) Негізгі сайт — Cloudflare Pages (https://fizika9.pages.dev).
#    Worker кодын бір файлға жинаймыз (_worker.js), ол тек /api/* және /img/* сұраныстарын өңдейді.
rm -rf .pages-build pages/dist
npx -y wrangler@latest deploy --dry-run --outdir .pages-build > /dev/null
cp -r dist pages/dist
cp .pages-build/index.js pages/dist/_worker.js
printf '{"version":1,"include":["/api/*","/img/*","/method*"],"exclude":[]}\n' > pages/dist/_routes.json
(cd pages && npx -y wrangler@latest pages deploy --project-name fizika9 --branch main --commit-dirty=true)

# 2) Ескі мекенжай https://fizika9.i-b-aseke.workers.dev — беттерді pages.dev-ке бағыттайды, API жұмыс істей береді
npx -y wrangler@latest deploy
