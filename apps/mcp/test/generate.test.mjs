import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { createMarkdownRenderer } from 'vitepress'
import declaration from 'uswds-design-data/accordion-with-contract'
import { specs } from 'uswds-design-data/markup'
import { lookup } from '../src/components/index.ts'

test('the generated package reference renders every Accordion part in the anatomy table', async () => {
  const file = new URL('../../../packages/design-data/docs/accordion.md', import.meta.url)
  const anatomy = readFileSync(file, 'utf8').split('## Anatomy\n')[1].split('\n## ')[0]
  const markdown = await createMarkdownRenderer(process.cwd())
  const html = markdown.render(anatomy)
  assert.match(html, /<table\b/)
  assert.equal(html.match(/<th>/g)?.length, 3)
  for (const { name } of declaration.anatomy) assert.ok(html.includes(`<td>${name}</td>`), name)
})

test('validator lookups use the shared TypeScript specifications directly', () => {
  for (const [id, spec] of Object.entries(specs)) assert.equal(lookup(id)?.spec, spec, id)
})

test('generate creates missing data directories and removes only stale catalog outputs', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'uswds-generate-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'src'))
  mkdirSync(join(cwd, 'docs/.vitepress'), { recursive: true })
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'junction')
  const generate = () => execFileSync(process.execPath, [resolve('scripts/generate.mjs')], { cwd })
  generate()
  const data = join(cwd, 'docs/public/design-data')
  const pages = join(cwd, 'docs/components')
  assert.ok(existsSync(join(data, 'accordion.json')))
  assert.ok(existsSync(join(data, 'components/accordion.json')))
  assert.ok(existsSync(join(pages, 'accordion.generated.md')))
  assert.ok(!existsSync(join(cwd, 'src/accordion.generated.ts')))

  const stale = [join(data, 'components/obsolete.json'), join(pages, 'obsolete.generated.md')]
  const authored = join(pages, 'guide.md')
  for (const path of [...stale, authored]) writeFileSync(path, '')
  generate()
  for (const path of stale) assert.ok(!existsSync(path))
  assert.ok(existsSync(authored))
})
