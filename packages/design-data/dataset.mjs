import { globSync, readFileSync } from 'node:fs'

const files = pattern => globSync(pattern, { cwd: import.meta.dirname }).sort()
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))

const tokenFiles = files('tokens/**/*.tokens.json')
if (!tokenFiles.length) throw new Error('SPEC-044 requires a tokens directory with *.tokens.json files')
export const cascades = tokenFiles.map(read)
export const tokens = cascades.flat()

export const relationshipSets = files('relationships/*.json').map(read)
export const relationships = relationshipSets.flat()
