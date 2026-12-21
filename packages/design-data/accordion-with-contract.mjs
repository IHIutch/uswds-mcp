import declaration from './components/accordion.json' with { type: 'json' }
import contract from './accordion-contract.json' with { type: 'json' }

export default {
  ...declaration,
  $extensions: { 'com.uswds-mcp': contract },
}
