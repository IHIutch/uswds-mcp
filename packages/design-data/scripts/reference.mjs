import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import component from '../components/accordion.json' with { type: 'json' }
import comparison from '../conformance/accordion/comparison.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
import { validate } from './validate.mjs'

const resolved = validate(component)
const { mappings: implementations, core, settingBindings, scenarios, checks: expectations, evidence, version, formatVersion } = component.$extensions['com.uswds-mcp']
const { allowMultiple } = component.options
const mappings = [
  { ...implementations.uswds, package: component.implementations[0].package },
  ...Object.values(comparison.mappings),
]

function link(id) {
  const { title, url, checked } = evidence[id] ?? comparison.evidence[id]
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

The [browser suite](../conformance/accordion/) checks the following public packages.

| Implementation | Package | Pinned version |
| --- | --- | --- |
${mappings.map(({ label, package: name }) => {
  const pinned = pkg.devDependencies[name]
  if (!pinned) throw new Error('Missing conformance dependency ' + name)
  return `| ${label} | \`${name}\` | ${pinned} |`
}).join('\n')}

${component.description}

**Multiple expansion** (\`allowMultiple\`, default \`${allowMultiple.default}\`) — ${allowMultiple.description} ${link(scenarios.find(s => s.id === 'accordion.multiple-expansion').source)}

## When to use an accordion

${component.documentBlocks.filter(block => block.type !== 'purpose').map(block => block.type === 'do-dont'
  ? `${block.content}\n\nA useful label is “${block.do}”. Avoid labels like “${block.dont}”.`
  : block.content).join('\n\n')}

${link('guidance')}

## Anatomy

| Part | Purpose | ${mappings.map(m => m.label).join(' | ')} |
| --- | --- | --- | --- | --- |
${component.anatomy.map(({ name: part, description }) =>
  `| ${part} | ${description} | ${mappings.map(m => `\`${m.parts[part]}\``).join(' | ')} |`).join('\n')}

## USWDS Core defaults

These values describe the stock Core stylesheet. Use the anatomy table to find the corresponding React and vanilla styling hooks. Either implementation can apply its own theme.

| Sass setting | Default | Part | Applies to | Token path | Stock value |
| --- | --- | --- | --- | --- | --- |
${Object.entries(settingBindings).map(([setting, binding]) => {
  const result = resolved.get(setting)
  return `| \`${setting}\` | \`${JSON.stringify(binding.default)}\` | ${binding.part} | ${binding.target} | ${result?.tokenPath.join(' → ') ?? 'Logical option'} | \`${result?.resolvedValue ?? binding.default}\` |`
}).join('\n')}

${core.styling.icon}

## Configuration

${mappings.map(m => `### ${m.label}

- **Item** — \`${m.parts.item}\`
- **Multiple** — \`${m.allowMultiple.name}\` (${m.allowMultiple.kind}). ${m.allowMultiple.description}
- **Initially open** — ${m.initial}
- **Styling** — ${m.styling}
- **Sources** — ${m.sources.map(link).join(' · ')}`).join('\n\n')}

## Two sections in stock USWDS

${core.setup.join(' ')}

Load the USWDS JavaScript and stylesheet. Replace the test labels with descriptive headings for your content.

\`\`\`html
${implementations.uswds.example.join('\n')}
\`\`\`

## Browser expectations

Check both pairs on mount and after every action. These cases describe observed behavior in the reference version.

${checks('browser')}

| Scenario | Start | Actions and expected open panels | Source |
| --- | --- | --- | --- |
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
