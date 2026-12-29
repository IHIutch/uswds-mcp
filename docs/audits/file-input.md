# File input audit

**Disposition — Mismatch.** In USWDS 3.14.0 a preview can name a different file from the one selected. The declaration describes the usual case accurately but omits this exception. Schema validation and MCP v2 delivery passed.

Reviewed [file-input.json at a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/packages/design-data/components/file-input.json) for [#73](https://github.com/IHIutch/uswds-mcp/issues/73) under [#58](https://github.com/IHIutch/uswds-mcp/issues/58).

## Preview mismatch

`anatomy[4].description` says the preview shows a name and thumbnail or icon for each selected file. Even with a visible preview and `has-files` true, an unrestricted input can display its **previous** file after a different input rejects a selection. A reader relying on the preview to confirm a replacement could submit the wrong document. The condition itself is reasonable. The smallest catalog correction is to qualify the preview description with this 3.14.0 limitation and direct consumers to the native `input.files` for the current selection.

The cause is upstream. [The validity flag](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L34-L35) is shared across instances. [The change handler](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L547-L607) sets it false on rejection. Only a successful check within the nonempty `accept` branch resets it. An unrestricted input skips that branch and then skips preview and status updates.

### Browser reproduction

Load the installed `@uswds/uswds@3.14.0` distribution's `dist/css/uswds.min.css` and `dist/js/uswds.min.js` with this body. Run the script below after enhancement. The browser check used synthetic files and native change events, without an upload.

```html
<div class="usa-form-group usa-form-group--error">
  <label class="usa-label usa-label--error" for="f">Proof</label>
  <span class="usa-hint" id="h">PDF</span>
  <span class="usa-error-message" id="m">Form error</span>
  <input class="usa-file-input" type="file" id="f" name="f" multiple
    accept=".pdf" aria-describedby="h" data-errormessage="PDF only">
</div>
<label for="g">Other</label>
<input class="usa-file-input" type="file" id="g">
```

```js
async function selectFiles(id, ...names) {
  const input = document.getElementById(id)
  const data = new DataTransfer()
  for (const name of names) {
    const type = name.endsWith('.pdf') ? 'application/pdf' : 'text/plain'
    data.items.add(new File(['test'], name, { type }))
  }
  input.files = data.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await new Promise(resolve => setTimeout(resolve, 1200))
  const box = input.closest('.usa-file-input')
  console.log([...input.files].map(file => file.name),
    [...box.querySelectorAll('.usa-file-input__preview')].map(p => p.innerText),
    input.getAttribute('aria-label'), box.querySelector('[aria-live]').textContent)
}
await selectFiles('g', 'first.txt')
await selectFiles('f', 'a.pdf', 'b.pdf')
await selectFiles('f', 'a.pdf', 'x.txt')
await selectFiles('g', 'other.txt')
await selectFiles('f', 'ok.pdf')
```

1. G initially previews first.txt. F shows two previews and “Change files”.
2. The mixed batch clears F's entire FileList and both previews. “PDF only” prefixes the input's instructions. The separate form error stays visible throughout. The [delayed live status](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L363-L381) can still name the old PDFs because rejection bypasses the status update.
3. G now holds other.txt but its preview and live status still name first.txt. With no initial G selection, the same sequence leaves G with one file and zero previews. Expect other.txt in the preview in either case.
4. F recovers with one preview, “Change file” and the original form error.

## Field evidence

- **Identity and guidance.** `name`, `displayName`, `description`, `meta.category` (inputs), and `meta.documentationUrl` identify the form control. `documentBlocks` cover browsing, dropping, explaining restrictions, preview and submission. [USWDS guidance](https://designsystem.digital.gov/components/file-input/) recommends one file per input, permits multiple selection and describes submission with the form. No asynchronous upload API is implied. `implementations[0]` identifies the web package and the [Twig initialization class](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/usa-file-input.twig#L5-L32).
- **Native options.** [Versioned fixtures](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-file-input/src/content) use false for single selection and true for multiple. `options.isMultiple` correctly maps to presence of `multiple`. `options.accept` is an optional string, unrestricted when omitted. Examples include `.pdf,.txt` and `image/*`. The JS check above uses case-sensitive substrings and strips wildcards from MIME patterns. The chooser description promises no strict validation. Required documents are guidance, with no dedicated required option in Twig.
- **Parts and slots.** Twig pairs required `label` and `field` by for/id, with optional `hint`. The form supplies `validation-message` above the field when `invalid` (Twig error flag). The enhanced target supplies `error` when `rejected`, optionally using `data-errorMessage`. All four text slots link to their namesake parts. [Sass](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/styles/_usa-file-input.scss#L30-L49) styles runtime rejection separately from the [form error and disabled wrapper](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/styles/_usa-file-input.scss#L176-L205). [FileReader and fallback classes](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L430-L510) generate previews, so there is no caller preview slot.
- **States and accessibility.** `has-files` and `rejected` describe outcomes with optional triggers omitted. `invalid` and `disabled` are persistent property states. Use [native disabled](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L83-L105) to prevent selection. ARIA-only styling does not enforce it. `accessibility.focusable` and `intents: ["choose"]` fit the enabled native file control, which remains available without JS. Connecting errors via aria-describedby is author guidance. Twig connects only the hint. [Enhancement](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L202-L222) adds an instruction aria-label, and the browser exposed “Change file” after selection despite the associated visible label. No claim of complete accessible naming or assistive technology testing follows.
- **Spectrum comparison.** [Drop zone 4.28.1](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/components/drop-zone.json) models a container, embedded button, illustration, interaction-triggered drag state and conditional banner. Its focusable input intent and conditional anatomy are useful parallels. USWDS uses a native chooser with [instruction spans](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-file-input/src/index.js#L192-L223), so a button reference, component fills and replacement banner do not apply. Drag styling is transient and controls none of the six declared parts.

## Reproduction and delivery

At the pinned checkout run `pnpm install --frozen-lockfile`, `pnpm check:adobe`, `pnpm check:cli` with design-data 0.65.0 on PATH, and `pnpm docs:build`.

- **Required checks passed.** Installed @adobe/design-data-spec 10.4.0 validated all 47 components including states and anatomy. Strict CLI dataset validation was clean and the component audit had zero errors. The [schema](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/schemas/component.schema.json) and [format](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data-spec/spec/component-format.md) checks cover a URI identifier, unique kebab-case name, display name, category, permitted top-level fields, web implementation with package, camelCase options with boolean prefix, and unique slots referencing declared parts. All three presentWhen state names resolve.
- **Optional CLI advisories.** SPEC-035 flags hint, validation-message and error outside the registry vocabulary. SPEC-073 lists draft anatomy. SPEC-123 reports no role, behavior contract or exemption.
- **Direct v2 check passed.** From apps/mcp use the [SDK discovery setup](https://github.com/IHIutch/uswds-mcp/blob/a80dc5518ec0d5ed53bbfc3f3228fc799d280dfc/apps/mcp/test/server.test.mjs#L25-L44) with Vite test mode and port 0. Connect only to `/mcp/v2`. The sole tool was `get_component` and `inputSchema.properties.component.enum` included `file-input`. Call with `{"component":"file-input"}`. Node strict deep equality passed against the parsed source for `structuredContent`, parsed `content[0].text` and the parsed GET of [the download path](https://uswds-mcp.com/design-data/components/file-input.json) on that same local origin.
- **Reference passed.** Inspect the built `apps/mcp/docs/.vitepress/dist/components/file-input.html` main element for [the reference route](https://uswds-mcp.com/components/file-input). Usage and accessibility prose, option types and false default, required and conditional parts, slot descriptions, two Unspecified and two Property triggers, focus and choose, package version, download and v2 arguments matched the source. The page inherits the preview limitation. These are baseline build checks independent of the current deployment.
