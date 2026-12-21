import { mkdirSync, writeFileSync } from 'node:fs'
import declaration from 'uswds-design-data/accordion-with-contract'
import { validate } from 'uswds-design-data/validate'
import { componentGuidance } from '../src/components/define-component.ts'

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
  const { checks } = accordionData
  // The v1 review workflow refers to templates and tools outside the USWDS declaration.
  const review = [
    'Review the template locally. Flag issues you can see in source and identify which checks need rendered HTML or a browser.',
    'For PHP loops, combine a page-unique accordion prefix with a unique row key. Escape the same ID for both attributes. Check two instances on one page for collisions.',
    'Flag missing targets, duplicate IDs and booleans output as 1 or an empty string. Check each control against the rendered document.',
    'Check that the page loads the USWDS styles and scripts. Use get_example for markup and asset paths.',
    'Tab to each trigger. Focus should be visible. Press Enter and Space in turn. The corresponding panel should open and close, with hidden and aria-expanded matching its visibility.',
    'Open two panels in one accordion. The first should close unless data-allow-multiple is present. A separate accordion should keep its state.',
    'With a screen reader, toggle a panel. Expect the trigger name and expanded or collapsed state. Collapsed content should be skipped.',
  ]
  const core = { ...accordionData.core, review }
  const activation = activationCases(accordionData)
  const { $extensions, ...component } = declaration
  const source = `https://github.com/uswds/uswds/blob/v${version}/`
  const extension = {
    ...accordionData, source, sources, guidance: componentGuidance(component.name),
    activation, core: { ...core, examples, settings },
  }
  // Preserve literal part names for defineComponent's compile-time reference checks.
  const spec = { component, activation, core, checks }
  writeFileSync('src/accordion.generated.ts', `export const accordionData = ${JSON.stringify(spec, null, 2)} as const\n`)
  const data = {
    ...component,
    $id: 'https://uswds-mcp.com/design-data/accordion.json',
    $extensions: { 'com.uswds-mcp': extension },
  }
  mkdirSync('docs/public/design-data/components', { recursive: true })
  writeFileSync('docs/public/design-data/components/accordion.json', JSON.stringify(component, null, 2) + '\n')
  writeFileSync('docs/public/design-data/accordion.json', JSON.stringify(data, null, 2) + '\n')
  writeFileSync('docs/.vitepress/accordion.generated.md', reference(data, extension))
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
