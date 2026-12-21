set -e
cd "$(dirname "$0")"
npx tsc --noEmit --strict --target es2022 --lib es2022,dom src/app.ts
npx esbuild src/app.ts --bundle --minify --format=iife --target=es2020,safari15 --outfile=dist/app.js
VER=$(date +%Y%m%d%H%M%S)
node -e '
const fs=require("fs");const js=fs.readFileSync("dist/app.js","utf8");
const html=fs.readFileSync("shell.html","utf8").replace("<script>/*APP*/</script>",()=>"<script>"+js+"</script>");
fs.writeFileSync("dist/index.html",html);
fs.writeFileSync("dist/sw.js",fs.readFileSync("sw.js","utf8").replace("__VER__",process.argv[1]));
fs.copyFileSync("manifest.webmanifest","dist/manifest.webmanifest");' "$VER"
mkdir -p dist/snd && cp snd/*.mp3 dist/snd/
cp menu-bg.webp title.png pearl.svg heart.webp heart-lost.webp bg-*.webp star-*.webp food-*.webp koi-gold.webp koi-dark.webp dist/
python3 make-icons.py
# Сайт для GitHub Pages
rm -rf docs && mkdir docs && cp -r dist/* docs/ && rm docs/app.js && touch docs/.nojekyll
