# USWDS MCP

USWDS MCP is an independent [Model Context Protocol](https://modelcontextprotocol.io/) server that helps coding agents build and review components from the [U.S. Web Design System](https://designsystem.digital.gov/).

An agent can look up examples rendered from USWDS templates, find Sass settings, and check rendered HTML against component requirements. The server also points out what still needs manual review, such as keyboard behavior.

## Try it

Add `https://uswds-mcp.com/mcp` to your MCP client as a Streamable HTTP server. No account or API key is required. Then ask your agent something like this.

> Show me a bordered USWDS accordion and explain how to let people open more than one section at a time.

The hosted validator receives the HTML you submit. Use sanitized examples or [run the server locally](docs/guide.md) for private markup.

[Getting started](https://uswds-mcp.com/guide) · [Component coverage](https://uswds-mcp.com/coverage) · [Example workflows](https://uswds-mcp.com/workflows)

## Contribute

Browse [open issues](https://github.com/IHIutch/uswds-mcp/issues) to find work to pick up. If you find a bug, open an issue with a minimal, sanitized example and describe what you expected to happen.

To work locally, clone the repository and run these commands from its root with Node.js 24.22+ (24.x) and pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Connect your client to `http://127.0.0.1:8787/mcp`. For component changes, start with the [component specifications](src/components/README.md). For documentation changes, edit [docs/](docs/) and preview with `pnpm docs:dev`.

Add or update tests for behavior changes and run `pnpm check` before opening a pull request. The offline suite needs Google Chrome and runs without API keys.
