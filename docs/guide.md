---
title: Connect your coding agent to the USWDS MCP server
titleTemplate: false
description: Configure a Streamable HTTP client for the hosted USWDS MCP server, verify the connection or run the server locally for private markup.
---

# Getting started

If your coding client supports remote MCP servers over Streamable HTTP, you can use the hosted prototype without installing a package or creating an account.

## Connect your client

Add a remote server named `uswds`. Select Streamable HTTP and enter the following URL in the client's MCP settings.

```text
https://uswds-mcp.com/mcp
```

If your client uses an `mcpServers` JSON configuration, merge the `uswds` entry into its existing list.

```json
{
  "mcpServers": {
    "uswds": {
      "url": "https://uswds-mcp.com/mcp"
    }
  }
}
```

## Verify the connection

Reconnect the client. In a new conversation, ask your agent the following.

> Call list_components on the uswds server. Which USWDS version and component IDs does it return?

The response should include `accordion` and `modal`. If the tools are missing, check that the server is enabled and that the URL ends in `/mcp`. Opening the endpoint in a browser does not test an MCP connection.

## Run locally

From a project checkout with Node.js 24.22+ on the 24.x line and pnpm 12, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Use `http://127.0.0.1:8787/mcp` in place of the hosted URL. Keep the process running while you use the tools.

Next, [try a review prompt](/workflows) or [check what leaves your client](/about).
