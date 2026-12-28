import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import component from '../accordion-with-contract.mjs'
import pkg from '../package.json' with { type: 'json' }
import { validate } from './validate.mjs'

const resolved = validate(component)
const { mappings: implementations, core, settingBindings, scenarios, checks: expectations, evidence, version, formatVersion } = component.$extensions['com.uswds-mcp']
const { allowMultiple } = component.options
const { uswds } = implementations
const { package: packageName } = component.implementations[0]
const pinned = pkg.devDependencies[packageName]
if (!pinned) throw new Error('Missing conformance dependency ' + packageName)

function tableHeader(...labels) {
  return `| ${labels.join(' | ')} |\n| ${labels.map(() => '---').join(' | ')} |`
}

function link(id) {
  const { title, url, checked } = evidence[id]
  return `[${title}](${url})${checked ? ` (checked ${checked})` : ''}`
}

function state(open) {
  return open.length ? open.join(' + ') : 'none'
}

function scenarioRow({ id, source, given, steps }) {
  const mode = given.allowMultiple ?? allowMultiple.default
  const setup = [mode ? 'Multiple' : 'Single', `open ${state(given.open)}`]
  if (given.focus)
    setup.push(`focus ${given.focus}`)
  const actions = steps.map(({ action, target, expectOpen, expectFocus }) => {
    const focus = expectFocus ? `, focus ${expectFocus}` : ''
    return `${action} ${target} → open ${state(expectOpen)}${focus}`
  })
  return `| \`${id}\` | ${setup.join(', ')} | ${actions.join('<br>') || 'Verify on mount'} | ${link(source)} |`
}

function checks(method) {
  return expectations.filter(check => check.verification === method)
    .map(check => `- ${check.description} [\`${check.id}\`](${evidence[check.source].url})`)
    .join('\n')
}

const markdown = `# ${component.displayName}

Independent reference for USWDS ${version} · Data format ${formatVersion}

The [browser suite](../conformance/accordion/) checks the official USWDS package.

${tableHeader('Implementation', 'Package', 'Pinned version')}
| ${uswds.label} | \`${packageName}\` | ${pinned} |

${component.description}

**Multiple expansion** (\`allowMultiple\`, default \`${allowMultiple.default}\`) — ${allowMultiple.description} ${link(scenarios.find(s => s.id === 'accordion.multiple-expansion').source)}

## When to use an accordion

${component.documentBlocks.filter(block => block.type !== 'purpose').map(block => block.type === 'do-dont'
  ? `${block.content}\n\nA useful label is “${block.do}”. Avoid labels like “${block.dont}”.`
  : block.content).join('\n\n')}

${link('guidance')}

## Anatomy

${tableHeader('Part', 'Purpose', uswds.label)}
${component.anatomy.map(({ name: part, description }) =>
  `| ${part} | ${description} | \`${uswds.parts[part]}\` |`).join('\n')}

## USWDS Core defaults

These values describe the stock Core stylesheet.

${tableHeader('Sass setting', 'Default', 'Part', 'Applies to', 'Token path', 'Stock value')}
${Object.entries(settingBindings).map(([setting, binding]) => {
  const result = resolved.get(setting)
  return `| \`${setting}\` | \`${JSON.stringify(binding.default)}\` | ${binding.part} | ${binding.target} | ${result?.tokenPath.join(' → ') ?? 'Logical option'} | \`${result?.resolvedValue ?? binding.default}\` |`
}).join('\n')}

${core.styling.icon}

## Configuration

- **Item** — \`${uswds.parts.item}\`
- **Multiple** — \`${uswds.allowMultiple.name}\` (${uswds.allowMultiple.kind}). ${uswds.allowMultiple.description}
- **Initially open** — ${uswds.initial}
- **Styling** — ${uswds.styling}
- **Sources** — ${uswds.sources.map(link).join(' · ')}

## Two sections in stock USWDS

${core.setup.join(' ')}

Load the USWDS JavaScript and stylesheet. Replace the test labels with descriptive headings for your content.

\`\`\`html
${uswds.example.join('\n')}
\`\`\`

## Browser expectations

Check both pairs on mount and after every action. These cases describe observed behavior in the reference version.

${checks('browser')}

${tableHeader('Scenario', 'Start', 'Actions and expected open panels', 'Source')}
${scenarios.map(scenarioRow).join('\n')}

## Manual review

These checks require review on the actual page. Passing the scenarios alone does not establish accessibility conformance.

${checks('manual')}

${[...new Set(expectations.filter(check => check.verification === 'manual').map(check => check.source))].map(link).join(' · ')}
`

const output = new URL('../docs/accordion.md', import.meta.url)
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== markdown)
    throw new Error('Stale accordion.md. Run pnpm generate')
}
else {
  writeFileSync(output, markdown)
}
