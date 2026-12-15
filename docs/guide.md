# Getting started

USWDS MCP gives your coding agent examples and implementation checks for the U.S. Web Design System. You can also [try the validator](/playground) without connecting a client.

## Connect your client

Choose a remote MCP server with Streamable HTTP transport. Name it `uswds` and enter this endpoint.

```text
https://uswds-mcp.jbhutch01.workers.dev/mcp
```

No credentials are required. For clients that accept URL-based JSON configuration, add this entry to your existing server list.

```json
{
  "mcpServers": {
    "uswds": {
      "url": "https://uswds-mcp.jbhutch01.workers.dev/mcp"
    }
  }
}
```

Reconnect the client and ask it to call `list_components`. Check that the response includes Accordion and Modal.

## Start with an example

> Use the USWDS MCP to show me a bordered accordion. Explain which IDs to change if I render it twice and how to test the keyboard behavior.

[Browse Accordion](/components/accordion) to try the same example with USWDS styles and scripts.

## Review a private template

> Call get_component_api for accordion with the component ID only. Review my PHP template locally. Flag mismatched IDs and missing attributes, then list what needs a browser check. Keep my source and rendered HTML local.

The hosted validator receives any markup passed to it. For private snippets, use the [browser playground](/playground) or compare the template to the API locally. [Read about privacy](/about).
