import { tokenFiles, relationshipFiles } from '../dataset.mjs'
import { globSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'

const [mode, ...targets] = process.argv.slice(2)
if (!['--check', '--write'].includes(mode) || !targets.length)
  throw new Error('Specify --check or --write and one or more consumer vendor directories')
const root = new URL('../', import.meta.url)
execFileSync(process.execPath, ['--test'], { cwd: root, stdio: 'inherit' })
const files = ['components/accordion.json', 'accordion.schema.json', 'contract.mjs',
  'dataset.mjs', 'resolve.mjs', ...tokenFiles, ...relationshipFiles]
for (const target of targets) {
  for (const file of globSync(['tokens/**/*.tokens.json', 'relationships/*.json'], { cwd: target })) {
    if (!files.includes(file)) throw new Error('Unexpected snapshot file ' + resolve(target, file))
  }
  for (const file of files) {
    const data = readFileSync(new URL(file, root))
    const destination = resolve(target, file)
    if (mode === '--write') {
      mkdirSync(dirname(destination), { recursive: true })
      writeFileSync(destination, data)
    } else if (!readFileSync(destination).equals(data)) {
      throw new Error('Stale snapshot ' + destination)
    }
  }
  console.log(mode, target)
}
