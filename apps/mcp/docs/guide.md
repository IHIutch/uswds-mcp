---
title: Connect your coding agent to the USWDS MCP server
titleTemplate: false
description: Configure a Streamable HTTP client for the hosted USWDS MCP server, verify the connection or run the server locally for private markup.
---

# Getting started

The hosted server requires a Streamable HTTP client that supports MCP `2026-07-28`. You can connect without a separate package or account.

Use `https://uswds-mcp.com/mcp` for the examples and validation tools below. To read component declarations, add `https://uswds-mcp.com/mcp/v2` as a separate server and [try the Button lookup](/design-data#look-up-a-button).

The hosted `/mcp` endpoint records [tool usage and outcomes](/about) in PostHog. To opt out, use `https://uswds-mcp.com/mcp?analytics=off` in the examples below.

## Connect your client

### Codex

Run these commands to add the server and confirm that `uswds` appears in your MCP server list. See the [Codex MCP setup docs](https://developers.openai.com/learn/docs-mcp#quickstart).

```sh
codex mcp add uswds --url 'https://uswds-mcp.com/mcp'
codex mcp list
```

### Claude Code

Run these commands from the project where you want to use the server. See the [Claude Code MCP setup docs](https://code.claude.com/docs/en/mcp#option-1-add-a-remote-http-server).

```sh
claude mcp add --transport http uswds 'https://uswds-mcp.com/mcp'
claude mcp list
```

### VS Code

With Copilot selected in VS Code Chat, run **MCP: Add Server** from the Command Palette. Choose **HTTP**, enter `https://uswds-mcp.com/mcp` as the URL and `uswds` as the server ID, then select **Global** followed by **Copilot Global**. See the [VS Code MCP setup docs](https://code.visualstudio.com/docs/agent-customization/mcp-servers#_add-a-server-by-url-or-command).

To configure it by hand, add this entry under `mcpServers` in `~/.copilot/mcp-config.json`. If you set `COPILOT_HOME`, use `mcp-config.json` in that directory. See the [Copilot MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration#_portable-configuration).

```json
{
  "mcpServers": {
    "uswds": {
      "type": "http",
      "url": "https://uswds-mcp.com/mcp",
      "tools": ["*"]
    }
  }
}
```

### Other MCP clients

Add a remote server named `uswds`. Select Streamable HTTP and enter the following URL in the client's MCP settings.

```text
https://uswds-mcp.com/mcp
```

If your client supports URL-only entries in an `mcpServers` JSON configuration, merge the `uswds` entry into its existing list.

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

Reconnect the client and ask your agent to list the components in a new conversation.

> Call list_components on the uswds server. Which USWDS version and component IDs does it return?

The response should include `accordion` and `modal`. If the tools are missing, check that the server is enabled and the URL path is `/mcp`. Keep `?analytics=off` if you opted out. Opening the endpoint in a browser does not test an MCP connection.

## Run locally

Use Node.js 24.22+ (24.x) and pnpm 12 to start the server from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Use `http://127.0.0.1:8787/mcp` in place of the hosted URL. Keep the process running while you use the tools.

Next, [try a review prompt](/workflows) or [check what leaves your client](/about).
