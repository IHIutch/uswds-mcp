import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import pkg from './package.json' with { type: 'json' }

test('the catalog entry point loads with only production dependencies', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'uswds-consumer-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const file of ['package.json', 'components.mjs', 'components', 'scripts'])
    cpSync(join(import.meta.dirname, file), join(dir, file), { recursive: true })
  for (const name of Object.keys(pkg.dependencies)) {
    const target = join(dir, 'node_modules', name)
    mkdirSync(dirname(target), { recursive: true })
    symlinkSync(join(import.meta.dirname, 'node_modules', name), target, 'junction')
  }

  const { components } = await import(pathToFileURL(join(dir, pkg.exports['./components'])))
  assert.equal(components.button.name, 'button')
})
