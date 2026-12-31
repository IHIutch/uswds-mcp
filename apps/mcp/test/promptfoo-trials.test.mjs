import assert from 'node:assert/strict'
import test from 'node:test'
import { cases, promptFor, score, trial } from '../evals/promptfoo/trials.mjs'

test('a malformed tool call fails one model trial and the next trial still runs', async () => {
  const bad = await trial({
    tool: { name: 'get_component' },
    prompt: promptFor('missing'),
    call: () => assert.fail('Malformed input reached MCP'),
    complete: async () => ({
      choices: [{ message: { tool_calls: [{ function: { name: 'get_component', arguments: '{"component":' } }] } }],
    }),
  })
  assert.deepEqual(score('missing', bad), ['Model returned malformed tool arguments'])

  const next = await trial({
    prompt: promptFor('missing'),
    complete: async () => ({
      choices: [{ finish_reason: 'stop', message: {
        content: JSON.stringify({ valid: false, replacement: cases.valid.split('\n')[1] }),
      } }],
    }),
  })
  assert.deepEqual(score('missing', next), [])
})
