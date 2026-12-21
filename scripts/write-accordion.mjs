import { mkdirSync, writeFileSync } from 'node:fs'
import { accordionData } from '../src/design-data/accordion.ts'
import { accordion } from '../src/components/accordion.ts'

export function writeAccordion(version, { sources, examples, settings }) {
  const { component, activation, core } = accordionData
  const source = `https://github.com/uswds/uswds/blob/v${version}/`
  const extension = {
    formatVersion: '0.1.0', version, source, sources, guidance: accordion.guidance,
    activation, core: { ...core, examples, settings },
  }
  const data = { ...component, $extensions: { 'com.uswds-mcp': extension } }
  mkdirSync('docs/public/design-data', { recursive: true })
  writeFileSync('docs/public/design-data/accordion.json', JSON.stringify(data, null, 2) + '\n')
  writeFileSync('docs/.vitepress/accordion.generated.md', reference(data, extension))
}

function reference({ anatomy, options, documentBlocks }, { version, core, activation, guidance, source, sources }) {
  const code = value => '`' + value + '`'
  const panels = numbers => numbers.join(', ') || 'None'
  const rows = (items, cells) => items.map(item => '| ' + cells(item).join(' | ') + ' |').join('\n')
  return `## When to use an accordion

${documentBlocks.map(block => block.content).join('\n\n')}

These recommendations summarize [USWDS guidance](${guidance.usage}) and [accessibility guidance](${guidance.accessibility}). The implementation details below use the pinned release.

## Markup for USWDS ${version}

${core.setup.join(' ')}

| Part | Selector | Purpose |
| --- | --- | --- |
${rows(anatomy, part => [part.name, code(core.parts[part.name].selector), part.description])}

${core.parts.trigger.attributes['aria-controls'].description}

## Options

| Option | Value | Root selector |
| --- | --- | --- |
${rows(Object.values(core.variants), variant => [code(variant.option), code(variant.value), code(variant.class ? '.' + variant.class : '[' + variant.attribute + ']')])}

${Object.entries(options).map(([key, option]) => '- ' + code(key) + ' — ' + option.description).join('\n')}

## Interaction

${Object.values(core.behavior).join('\n\n')}

Panel numbers start at 1. Test each row with each input (${core.activationInputs.join(', ')}).

| Allow multiple | Open before | Activate | Open after |
| --- | --- | --- | --- |
${rows(activation, step => [step.allowMultiple ? 'Yes' : 'No', panels(step.before), step.activate, panels(step.after)])}

## Sass settings

${core.styling.icon}

| Setting | Default | Affects |
| --- | --- | --- |
${rows(core.settings, setting => [code(setting.name), code(JSON.stringify(setting.default)), setting.target])}

## Review in context

${core.review.map(check => '- ' + check).join('\n')}

See the [USWDS accessibility tests](${guidance.tests}). ${guidance.scope}

## Pinned sources

${Object.entries(sources).map(([key, path]) => '- [' + key + '](' + source + path + ')').join('\n')}
`
}
