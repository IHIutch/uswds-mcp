import { client, syncDataset } from './langfuse.mjs'

const lf = client()
try {
  console.log(`uswds-mcp dataset • ${await syncDataset(lf)} items updated`)
} finally {
  await lf.shutdown()
}
