# Accordion

Independent reference for USWDS 3.14.0 · Data format 0.4.0

The [browser suite](../conformance/accordion/) checks the following public packages.

| Implementation | Package | Pinned version |
| --- | --- | --- |
| Stock USWDS | `@uswds/uswds` | 3.14.0 |
| React | `@uswds-tailwind/react` | 2.0.0-beta.2 |
| Vanilla JS | `@uswds-tailwind/compat` | 2.0.0-beta.2 |

Show and hide sections of content.

**Multiple expansion** (`allowMultiple`, default `false`) — Keep other panels open when opening a panel. [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js)

## When to use an accordion

Use an accordion when space is limited and visitors can find the few sections they need by scanning the headings.

Keep short content visible. If most people need every section or need to compare them side by side, use headings and ordinary text.

Name each section for what someone will find inside. Make the full heading button clickable and leave space between it and the first link or control in the panel.

A useful label is “Documents to bring to your appointment”. Avoid labels like “Learn more”.

Choose a heading level that fits the page outline. Put a native button inside each heading. Give its panel a page-unique ID and use that ID in aria-controls. Let aria-expanded convey the state without adding it to the label.

Leave panels visible in the initial HTML so people can read them if JavaScript fails. Let USWDS apply hidden during initialization.

[USWDS component guidance](https://designsystem.digital.gov/components/accordion/) (checked 2026-12-20)

## Anatomy

| Part | Purpose | Stock USWDS | React | Vanilla JS |
| --- | --- | --- | --- | --- |
| root | Groups the sections that share an expansion policy. | `.usa-accordion` | `Accordion.Root` | `data-scope="accordion" data-part="root"` |
| heading | Introduces a section. | `.usa-accordion__heading` | `Author-supplied heading` | `Author-supplied heading` |
| trigger | Toggles the associated panel. | `.usa-accordion__button` | `Accordion.ItemTrigger` | `data-part="item-trigger"` |
| content | Holds the section’s collapsible content. | `.usa-accordion__content` | `Accordion.ItemContent` | `data-part="item-content"` |

## USWDS Core defaults

These values describe the stock Core stylesheet. Use the anatomy table to find the corresponding React and vanilla styling hooks. Either implementation can apply its own theme.

| Sass setting | Default | Part | Applies to | Token path | Stock value |
| --- | --- | --- | --- | --- | --- |
| `$theme-accordion-background-color` | `"default"` | content | panel background | body-background → white | `#ffffff` |
| `$theme-accordion-border-color` | `"base-lightest"` | content | bordered panel border | base-lightest → gray-5 | `#f0f0f0` |
| `$theme-accordion-border-width` | `0.5` | content | bordered panel border | 05 | `0.25rem` |
| `$theme-accordion-button-background-color` | `"base-lightest"` | trigger | button background | base-lightest → gray-5 | `#f0f0f0` |
| `$theme-accordion-font-family` | `"body"` | root | accordion and heading font family | body → sans → source-sans-pro | `Source Sans Pro Web` |
| `$theme-accordion-icon-position` | `"start"` | trigger | default icon position | Logical option | `start` |

The plus and minus icons come from CSS. The theme places them at the start of the line, on the left in left-to-right text and the right in right-to-left text. Use usa-accordion--icon-start or usa-accordion--icon-end on the group to override the theme. No separate icon element is needed.

## Configuration

### Stock USWDS

- **Item** — `Heading and panel siblings`
- **Multiple** — `data-allow-multiple` (attribute). Presence enables it, even with the string "false".
- **Initially open** — Set aria-expanded="true" on the trigger.
- **Styling** — Read aria-expanded on the button.
- **Sources** — [USWDS template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/usa-accordion.twig) · [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) · [USWDS toggle helper](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js)

### React

- **Item** — `Accordion.Item`
- **Multiple** — `multiple` (prop). Pass true to Root. The prop does not emit data-multiple.
- **Initially open** — Pass an array of item values to defaultValue on Root.
- **Styling** — Item, trigger and panel expose data-state="open" or "closed". ItemIndicator is optional.
- **Sources** — [React Accordion](https://github.com/IHIutch/uswds-tailwind/blob/next/packages/react/src/accordion/accordion.tsx) · [Shared DOM connector](https://github.com/IHIutch/uswds-tailwind/blob/next/packages/machines/accordion-compat/src/accordion.connect.ts)

### Vanilla JS

- **Item** — `data-part="item"`
- **Multiple** — `data-multiple` (attribute). Add to the root. Omission or the exact string "false" disables it.
- **Initially open** — Give each item a unique data-value and mark open items with data-state="open".
- **Styling** — Item, trigger and panel expose data-state="open" or "closed".
- **Sources** — [Vanilla Accordion](https://github.com/IHIutch/uswds-tailwind/blob/next/packages/compat/src/accordion.ts) · [Shared DOM connector](https://github.com/IHIutch/uswds-tailwind/blob/next/packages/machines/accordion-compat/src/accordion.connect.ts)

## Two sections in stock USWDS

Match heading levels to the page. When repeating markup, change panel IDs and matching aria-controls together. To start with a section open, set aria-expanded="true" on its button. In single-open mode, mark at most one section open.

Load the USWDS JavaScript and stylesheet. Replace the test labels with descriptive headings for your content.

```html
<div class="usa-accordion">
  <h2 class="usa-accordion__heading">
    <button type="button" class="usa-accordion__button"
      aria-expanded="false" aria-controls="panel-a">Section a</button>
  </h2>
  <div class="usa-accordion__content" id="panel-a">Content a</div>
  <h2 class="usa-accordion__heading">
    <button type="button" class="usa-accordion__button"
      aria-expanded="false" aria-controls="panel-b">Section b</button>
  </h2>
  <div class="usa-accordion__content" id="panel-b">Content b</div>
</div>
```

## Browser expectations

Check both pairs on mount and after every action. These cases describe observed behavior in the reference version.

- Each button’s aria-controls equals the unique ID of its own panel. [`accordion.association`](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/usa-accordion.twig)
- An open panel is visible and lacks hidden. A closed panel is hidden. The trigger’s aria-expanded matches the open state. [`accordion.expanded`](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js)

| Scenario | Start | Actions and expected open panels | Source |
| --- | --- | --- | --- |
| `accordion.single-expansion` | Single, open none | click a → open a<br>click b → open b | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.initial-state` | Single, open b | Verify on mount | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.click-toggle` | Single, open none | click a → open a<br>click a → open none | [USWDS toggle helper](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js) |
| `accordion.multiple-expansion` | Multiple, open none | click a → open a<br>click b → open a + b | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.enter` | Single, open none, focus a | Enter a → open a, focus a<br>Enter a → open none, focus a | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.space` | Single, open none, focus a | Space a → open a, focus a<br>Space a → open none, focus a | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.close-one` | Multiple, open a + b | click a → open b | [USWDS initialization and click handling](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-accordion/src/index.js) |
| `accordion.close-last` | Single, open b | click b → open none | [USWDS toggle helper](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/js/utils/toggle.js) |

## Manual review

These checks require review on the actual page. Passing the scenarios alone does not establish accessibility conformance.

- Check that headings fit the surrounding outline and each button describes its section. [`accordion.heading`](https://designsystem.digital.gov/components/accordion/)
- With a screen reader, check the name, button role and announced expanded or collapsed state before and after activation. [`accordion.announcement`](https://designsystem.digital.gov/components/accordion/accessibility-tests/)
- At 200% zoom, read each panel without horizontal scrolling. Tab through buttons and links and check that focus stays visible. [`accordion.zoom`](https://designsystem.digital.gov/components/accordion/accessibility-tests/)
- Click near either end of a heading button. Confirm the panel toggles. Activate the first link or control inside the panel and confirm the heading does not toggle. [`accordion.target`](https://designsystem.digital.gov/components/accordion/)
- Use Tab and Shift+Tab through an open group. Check that focus follows reading order, skips collapsed content and can leave without closing the panel. Hover and focus alone should not toggle a panel. [`accordion.navigation`](https://designsystem.digital.gov/components/accordion/accessibility-tests/)
- Navigate by heading with a screen reader. Confirm the level and label of each section, then use Enter and Space to open and close it. Read the revealed content and verify that closed content is skipped. [`accordion.reading`](https://designsystem.digital.gov/components/accordion/accessibility-tests/)

[USWDS component guidance](https://designsystem.digital.gov/components/accordion/) (checked 2026-12-20) · [USWDS accessibility tests](https://designsystem.digital.gov/components/accordion/accessibility-tests/) (checked 2026-12-20)
