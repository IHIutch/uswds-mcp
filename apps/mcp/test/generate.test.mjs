import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { specs } from 'uswds-design-data/markup'
import { lookup } from '../src/components/index.ts'

test('validator lookups use the same specification and catalog shape for every component', () => {
  for (const [id, spec] of Object.entries(specs)) {
    const record = lookup(id)
    assert.equal(record.spec, spec, id)
    assert.deepEqual(Object.keys(record).sort(), ['choices', 'examples', 'settings', 'sources', 'spec', 'unsupported'], id)
    for (const setting of record.settings) {
      assert.deepEqual(Object.keys(setting).sort(), ['default', 'name', 'target', 'tokenFamilies', 'type'], setting.name)
    }
  }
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
  assert.ok(!existsSync(join(data, 'accordion.json')))
  assert.ok(existsSync(join(data, 'components/accordion.json')))
  assert.ok(existsSync(join(pages, 'accordion.generated.md')))
  assert.ok(!existsSync(join(cwd, 'src/accordion.generated.ts')))

  const stale = [join(data, 'obsolete.json'), join(data, 'components/obsolete.json'), join(pages, 'obsolete.generated.md')]
  const authored = join(pages, 'guide.md')
  for (const path of [...stale, authored]) writeFileSync(path, '')
  generate()
  for (const path of stale) assert.ok(!existsSync(path))
  assert.ok(existsSync(authored))
})
