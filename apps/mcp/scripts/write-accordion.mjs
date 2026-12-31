import { mkdirSync, writeFileSync } from 'node:fs'
import declaration from 'uswds-design-data/accordion-with-contract'
import { validate } from 'uswds-design-data/validate'
import { specs } from 'uswds-design-data/markup'

export const accordionData = declaration.$extensions['com.uswds-mcp']
const resolved = validate(declaration)

export function accordionSettings(settings) {
  for (const [name, binding] of Object.entries(accordionData.settingBindings)) {
    if (settings.find(setting => setting.name === name)?.default !== binding.default)
      throw new Error('Accordion token disagrees with installed Sass for ' + name)
  }
  return settings.map(setting => ({ ...setting, ...resolved.get(setting.name) }))
}

// Existing API callers use one-based panel numbers. Collapse equivalent keyboard and click steps.
function activationCases({ items, scenarios }) {
  const number = id => items.indexOf(id) + 1
  const cases = new Map()
  for (const { given, steps } of scenarios) {
    let before = given.open.map(number)
    for (const step of steps) {
      const after = step.expectOpen.map(number)
      const allowMultiple = given.allowMultiple ?? declaration.options.allowMultiple.default
      const row = { allowMultiple, before, activate: number(step.target), after }
      cases.set(JSON.stringify(row), row)
      before = after
    }
  }
  return [...cases.values()]
}

export function writeAccordion(version, { sources, examples, settings }) {
  if (version !== accordionData.version) throw new Error('Accordion data and installed USWDS versions differ')
  const { $extensions, ...component } = declaration
  const { guidance, review } = specs.accordion
  const activation = activationCases(accordionData)
  const source = `https://github.com/uswds/uswds/blob/v${version}/`
  const extension = {
    ...accordionData, source, sources, guidance,
    activation, core: { ...accordionData.core, review, examples, settings },
  }
  const data = {
    ...component,
    $id: 'https://uswds-mcp.com/design-data/accordion.json',
    $extensions: { 'com.uswds-mcp': extension },
  }
  mkdirSync('docs/public/design-data', { recursive: true })
  writeFileSync('docs/public/design-data/accordion.json', JSON.stringify(data, null, 2) + '\n')
  writeFileSync('docs/.vitepress/accordion.generated.md', reference(data, extension))
  const { options, anatomy, slots, states, accessibility, documentBlocks } = component
  const { stateBindings, activationInputs } = accordionData.core
  return { stateBindings, activationInputs, options, anatomy, slots, states, accessibility, documentBlocks, activation, checks: accordionData.checks }
}

function reference({ anatomy, options, documentBlocks }, { version, core, activation, guidance, source, sources, checks, mappings }) {
  const code = value => '`' + value + '`'
  const panels = numbers => numbers.join(', ') || 'None'
  const rows = (items, cells) => items.map(item => '| ' + cells(item).join(' | ') + ' |').join('\n')
  return `## When to use an accordion

${documentBlocks.filter(block => block.type !== 'accessibility').map(block => block.type === 'do-dont'
  ? block.content + '\n\nA useful label is “' + block.do + '”. Avoid labels like “' + block.dont + '”.'
  : block.content).join('\n\n')}

These recommendations summarize [USWDS guidance](${guidance.usage}) and [accessibility guidance](${guidance.accessibility}). The implementation details below use the pinned release.

## Markup for USWDS ${version}

${documentBlocks.filter(block => block.type === 'accessibility').map(block => block.content).join('\n\n')}

${core.setup.join(' ')}

Load the USWDS initialization script in the page head before the stylesheet. Load the USWDS bundle before the closing body tag. The markup below uses test labels. Replace them with descriptive headings for your content.

~~~html
${mappings.uswds.example.join('\n')}
~~~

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

| Setting | Sass default | Token path | Stock value | Affects |
| --- | --- | --- | --- | --- |
${rows(core.settings, setting => [code(setting.name), code(JSON.stringify(setting.default)),
    setting.tokenPath?.map(code).join(' → ') ?? 'Logical option',
    code(setting.resolvedValue ?? setting.default), setting.target])}

The panel’s ${code('default')} background follows the body theme. The bordered variant adds a half-grid-unit border on three sides. Its ${code('0.25rem')} width equals 4px at a 16px root size. The font value names the first family in the fallback stack.

## Accessibility checks

${checks.filter(check => check.verification === 'manual').map(check => '- ' + check.description).join('\n')}

## Review in context

${core.review.map(check => '- ' + check).join('\n')}

See the [USWDS accessibility tests](${guidance.tests}). ${guidance.scope}

## Pinned sources

${Object.entries(sources).map(([key, path]) => '- [' + key + '](' + source + path + ')').join('\n')}
`
}
