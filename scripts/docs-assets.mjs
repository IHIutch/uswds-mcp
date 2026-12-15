import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const dist = 'node_modules/@uswds/uswds/dist'
const output = 'docs/public/uswds'
const catalog = JSON.parse(readFileSync('src/catalog.json', 'utf8'))
rmSync(output, { recursive: true, force: true })
mkdirSync(output, { recursive: true })
cpSync('node_modules/@uswds/uswds/LICENSE.md', output + '/LICENSE.txt')
for (const path of ['css/uswds.min.css', 'js/uswds-init.min.js', 'js/uswds.min.js', 'img', 'fonts']) {
  cpSync(dist + '/' + path, output + '/' + path, { recursive: true })
}

// Only pinned templates get executable previews. The playground never writes HTML here.
for (const [name, entry] of Object.entries(catalog.components)) {
  for (const { id, html } of entry.examples) {
    const preview = html.replaceAll('https://designsystem.digital.gov/img/introducing-uswds-2-0/built-to-grow--alt.jpg', '/landscape.svg')
    writeFileSync(`${output}/${name}-${id}.html`, `<!doctype html>
<html lang="${id.includes('lang-es') ? 'es' : 'en'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} / ${id}</title>
<script src="./js/uswds-init.min.js"></script>
<link rel="stylesheet" href="./css/uswds.min.css">
<style>body{padding:20px;margin:0}body>.usa-card-group{margin-top:0}</style></head>
<body>${preview}<script src="./js/uswds.min.js"></script></body></html>`)
  }
}
