import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { chromium } from 'playwright-core'
import { grade, unmatchedClasses } from '../evals/promptfoo/implementation/browser.mjs'

const radio = `<fieldset><legend>Delivery</legend>
  <div class="usa-radio"><input class="usa-radio__input" type="radio" id="email" name="method" checked>
    <label class="usa-radio__label" for="email">Email</label></div>
  <div class="usa-radio"><input class="usa-radio__input" type="radio" id="post" name="method">
    <label class="usa-radio__label" for="post">Post</label></div>
</fieldset>`
const table = `<table class="usa-table usa-table--stacked"><caption>Office hours</caption>
  <thead><tr><th scope="col">Office</th><th scope="col">Hours</th></tr></thead>
  <tbody>
    <tr><th scope="row" data-label="Office">East</th><td data-label="Hours">9–5</td></tr>
    <tr><th scope="row" data-label="Office">West</th><td data-label="Hours">8–4</td></tr>
  </tbody></table>`
const accordion = readFileSync('test/fixtures/benefits.html', 'utf8').split('\n<div class="usa-accordion ')[0]

test('browser grades generated fragments with stock USWDS', async t => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  t.after(() => browser.close())
  for (const [task, html] of Object.entries({ radio, table, accordion })) {
    assert.deepEqual(await grade(browser, task, html), [], task)
  }
  assert.deepEqual(await grade(browser, 'table', '<figure>' + table + '</figure>'), [])
  assert.deepEqual(unmatchedClasses(accordion.replace('usa-prose', 'usa-accordion--multiselectable')), ['usa-accordion--multiselectable'])
  for (const [task, html, defect] of [
    ['radio', radio.replace('for="post"', 'for="email"'), 'Post label association'],
    ['radio', radio.replace('name="method"', 'name="other"'), 'Shared nonempty name'],
    ['table', table.replace(/<thead>.*<\/thead>/, ''), 'Column headers'],
    ['table', table.replace('data-label="Office"', 'data-label="Hours"'), 'Values and matching mobile labels'],
    ['accordion', accordion.replace('data-allow-multiple', ''), 'Enter keeps both panels open'],
  ]) {
    assert.ok((await grade(browser, task, html)).includes(defect), defect)
  }
  for (const answer of ['Done!', radio + '<script>alert(1)</script>', radio.replace('<input', '<input onclick="fetch()"')]) {
    assert.match((await grade(browser, 'radio', answer))[0], /passive HTML/)
  }
})

test('Promptfoo grades matched artifacts independently of tool use', async () => {
  process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
  process.env.PROMPTFOO_DISABLE_UPDATE = '1'
  const { compare } = await import('../evals/promptfoo/trials.mjs')
  const { implementation, tasks } = await import('../evals/promptfoo/implementation/trials.mjs')
  const rows = []
  const summary = await compare({
    suite: implementation, model: 'scripted', repetitions: 1, record: row => rows.push(row),
    async complete({ messages, tools }) {
      assert.equal(messages[0].role, 'system')
      const task = Object.keys(tasks).find(key => tasks[key] === messages[1].content)
      assert.ok(task)
      const names = tools?.map(tool => tool.function.name)
      assert.ok(!names?.includes('send_feedback'))
      const name = names?.includes('get_component') ? 'get_component' : 'get_component_api'
      if (tools && messages.length === 2) {
        return { usage: { total_tokens: 3 }, choices: [{ message: { role: 'assistant', tool_calls: [
          { id: 'test', type: 'function', function: { name, arguments: JSON.stringify({ component: task }) } },
        ] } }] }
      }
      if (tools) assert.equal(messages.at(-1).role, 'tool')
      const content = task === 'table' ? table.replace(/<thead>.*<\/thead>/, '') : { accordion, radio }[task]
      return { usage: { total_tokens: 5 }, choices: [{ finish_reason: 'stop', message: { content } }] }
    },
  })
  assert.equal(summary.stats.successes, 6)
  assert.equal(summary.stats.failures, 3)
  assert.equal(rows.length, 9)
  for (const row of rows) {
    assert.equal(row.tokens, row.arm === 'none' ? 5 : 8)
    assert.equal(row.calls.length, row.arm === 'none' ? 0 : 1)
    assert.equal(row.failures.length === 0, row.task !== 'table')
    if (row.arm === 'v2') assert.equal(JSON.parse(row.calls[0].output).name, row.task)
  }
})
