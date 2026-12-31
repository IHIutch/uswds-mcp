import { components } from 'uswds-design-data/components'

function lookup(description, args, assertion) {
  return {
    description,
    vars: { args },
    assert: [{ type: 'javascript', value: `file://./assertions.mjs:${assertion}` }],
  }
}

export default {
  description: 'USWDS MCP v2 responses',
  providers: [{
    id: 'mcp',
    config: {
      enabled: true,
      server: { url: process.env.EVAL_MCP_V2_URL || 'http://127.0.0.1:8787/mcp/v2' },
      tools: ['get_component'],
      // Show readable JSON in the viewer. Assertions inspect the full raw MCP response.
      transformResponse: '({ output: result.structuredContent ?? result.content[0].text })',
    },
  }],
  prompts: ['{"tool":"get_component","args":{{args | dump}}}'],
  tests: [
    ...Object.keys(components).map(component => lookup(component, { component }, 'declaration')),
    lookup('unknown component', { component: 'unknown' }, 'invalid'),
    lookup('missing component', {}, 'invalid'),
    lookup('wrong component type', { component: 42 }, 'invalid'),
    lookup('extra argument', { component: 'button', variant: 'secondary' }, 'invalid'),
  ],
}
