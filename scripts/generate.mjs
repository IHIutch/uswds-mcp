import { readFileSync, writeFileSync } from 'node:fs'
import Twig from 'twig'

const read = path => readFileSync(`node_modules/@uswds/uswds/${path}`, 'utf8')
const { version } = JSON.parse(read('package.json'))
const base = 'packages/usa-accordion/src'
const template = `${base}/usa-accordion.twig`
const accordion = Twig.twig({ data: read(template) })
const variants = {
  default: 'Opening a panel closes its siblings.',
  bordered: 'Add a border around each panel.',
  multiselectable: 'Allow multiple panels to stay open.',
}

const examples = Object.entries(variants).map(([id, description]) => {
  const suffix = id === 'default' ? '' : `~${id}`
  const fixture = `${base}/content/usa-accordion${suffix}.json`
  const html = accordion.render(JSON.parse(read(fixture)))
  return { id, description, fixture, html }
})

writeFileSync('src/accordion.json', JSON.stringify({ version, template, examples }, null, 2) + '\n')
