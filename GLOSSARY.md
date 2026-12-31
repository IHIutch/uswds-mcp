# USWDS Design Data

We use this vocabulary to describe how USWDS components are represented in authored HTML. An Accordion illustrates how the same component can appear several times on a page, each with its own sections.

## Language

### Components and markup

**Component declaration**:
The shared definition of a USWDS component, including its **Anatomy parts**, options, slots, and states.
_Avoid_: Schema (the rules for writing a declaration)

**Component instance**:
One occurrence of a component in a document. An Accordion with three sections is one instance with three **Items**.

**Anatomy part**:
A named piece of a component, such as the heading, trigger, or content of an Accordion. A part can be visually absent while its HTML element remains in the document.
_Avoid_: DOM node, selector

**HTML binding**:
The connection between a **Component declaration** and the authored markup that represents its parts, structure, references, and options.

**Part selector**:
The identifying feature of an **Anatomy part** in HTML. An element carrying the Accordion trigger class is recognizable as a trigger even if its tag is wrong.

The [HTML binding schema](packages/design-data/scripts/html-binding.mjs) requires a key for every anatomy part. Use `null` for a part with no authored element, such as the [CSS-generated Alert icon](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/mixins/helpers/alert-status-styles.scss#L111-L138). An optional heading still has a selector.

**Element constraint**:
The set of HTML element types allowed for an **Anatomy part**. An Accordion heading can use any heading level, while its trigger must be a button.

**Attribute constraint**:
A requirement on an attribute of an **Anatomy part**, including whether it must be present and which values are allowed. An Accordion trigger needs a button type of “button” and an expanded state of “true” or “false”.

The optional `data-indeterminate` attribute in the [Checkbox template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-checkbox/src/usa-checkbox.twig) is a styling marker. Its presence does not set the input’s `indeterminate` property.

### Structure and ownership

**Anatomy containment**:
The visual enclosure of **Anatomy parts** within a component. This grouping alone does not establish a direct parent in HTML.

**HTML root**:
The top-level **Anatomy part** that represents one **Component instance** in HTML. Like a [Spectrum visual recipe](https://github.com/adobe/spectrum-design-data/blob/c4256ad9409425ff81abe80eb2ab432b52a35ded/packages/design-data/visuals/checkbox.json#L1-L5), the binding can name this part with `root`. Checkbox uses `"root": "container"`. Its `parts.container.selector` identifies `.usa-checkbox`, which [provides the background](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/mixins/helpers/checkbox-and-radio-colors.scss#L76-L78) for the control and label.

**Direct child**:
An element immediately inside its parent with no intervening wrapper. The Accordion trigger is a direct child of its heading.

Checkbox lists its direct children in `structure.container.children`. In the [tile template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-checkbox/src/usa-checkbox--tile.twig), the label must immediately follow the input inside `.usa-checkbox`.

When a structure rule specifies a `wrapper`, one element matching that selector sits between the parent and the listed children. The [USWDS 3.14.0 Alert template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-alert/src/usa-alert.twig) places the optional heading and required message inside `.usa-alert__body`.

In the [Modal template](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-modal/src/usa-modal.twig#L9-L73), only some children of `.usa-modal__content` belong inside `.usa-modal__main`. A `wrapper` entry in `children` groups those children and leaves Close alongside it. Its `min` and `max` count wrappers. Each repeating footer list item contains one `[data-close-modal]` button. An inline selector describes this control inside the button group without adding an anatomy part.

**Repeating group**:
An ordered sequence of sibling parts that can occur more than once under the same parent. In an Accordion, each heading is immediately followed by its content panel.

**Item**:
One occurrence of a **Repeating group**. An Accordion item consists of a heading and its panel, even though no element wraps the pair.
_Avoid_: Component instance, item wrapper

**Cardinality**:
The minimum and maximum number of occurrences allowed under one parent. An Accordion needs at least one **Item**, and each heading needs exactly one trigger.

**Part reference**:
A link from one **Anatomy part** to another through an identifier. The Accordion trigger’s aria-controls attribute names its panel by ID.

**Reference scope**:
The boundary within which a **Part reference** may point. An Accordion panel ID must be unique across the document, and the target must belong to the trigger’s own **Item**.

With `"scope": "component"`, the target belongs to the same **Component instance**. Each `.usa-checkbox` is one instance. Its label’s `for` must match the unique ID of that option’s input.

Prefer a native `<button type="button">` to open a modal. USWDS also supports an anchor. The [Modal fixture](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-modal/src/test/template.html#L7-L21) shows both controls outside the same dialog. Each uses `aria-controls` to name the dialog by ID. `external` counts controls per root using that reference. An attribute’s `on` limits it to the listed elements. Only the button needs `type="button"`, and only the anchor needs `href` with the `#` prefix.

With `"type": "idrefs"` and `"scope": "document"`, a space-separated list names existing elements by ID. Modal’s `aria-describedby` can point to the Prose element in the fixture or to [a paragraph inside it](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-modal/src/usa-modal.twig#L17-L20), even though neither target is required to be a separate anatomy part.

### Options

**Option binding**:
The way a component option is expressed on a particular **Anatomy part** in HTML.

**Class binding**:
An **Option binding** in which a class represents a particular option value. A boolean class applies when the option is true unless `when` specifies otherwise. A `null` class for a string option’s default means to omit the modifier. The [USWDS 3.14.0 Alert examples](https://github.com/uswds/uswds/tree/v3.14.0/packages/usa-alert/src/content) omit the status modifier for plain alerts and use `usa-alert--no-icon` when `hasIcon` is false.

**Presence binding**:
An **Option binding** in which an attribute’s presence enables the option. On an Accordion, data-allow-multiple enables multiple open panels even when its value is “false”.

Without an `attribute`, presence counts the optional child named by `part`. The part’s `presentWhen` must include that option set to true. In [Modal](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-modal/src/usa-modal.twig#L17-L61), supplying content or footer actions adds the corresponding element.
