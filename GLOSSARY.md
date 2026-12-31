# USWDS Design Data

We use this vocabulary to describe how USWDS components are represented in authored HTML. An Accordion illustrates how the same component can appear several times on a page, each with its own sections.

## Language

### Components and markup

**Component declaration**:
The shared definition of a USWDS component, including its **Anatomy parts**, options, slots, and states.
_Avoid_: Schema (the rules for writing a declaration)

**Component instance**:
One occurrence of a component in a document. An Accordion with three sections is one instance with three **Items**.

In the [USWDS Radio example](https://github.com/uswds/uswds/blob/v3.14.0/packages/usa-radio/src/usa-radio.twig), each `.usa-radio` is one instance. Its `root` names the `container` part, which [provides the background](https://github.com/uswds/uswds/blob/v3.14.0/packages/uswds-core/src/styles/mixins/helpers/checkbox-and-radio-colors.scss#L76-L78) for the control and label. The selector lives in `parts.container` and the input and label appear in order in `structure.container.children`.

The enclosing `group` describes the fieldset and legend once per question. Its `sharedAttribute` identifies the input’s `name`, which has the same value across the options. Each label points to its own option’s input.

**Anatomy part**:
A named piece of a component, such as the heading, trigger, or content of an Accordion. A part can be visually absent while its HTML element remains in the document.
_Avoid_: DOM node, selector

**HTML binding**:
The connection between a **Component declaration** and the authored markup that represents its parts, structure, references, and options.

**Part selector**:
The identifying feature of an **Anatomy part** in HTML. An element carrying the Accordion trigger class is recognizable as a trigger even if its tag is wrong.

**Element constraint**:
The set of HTML element types allowed for an **Anatomy part**. An Accordion heading can use any heading level, while its trigger must be a button.

**Attribute constraint**:
A requirement on an attribute of an **Anatomy part**, including whether it must be present and which values are allowed. An Accordion trigger needs a button type of “button” and an expanded state of “true” or “false”.

### Structure and ownership

**Anatomy containment**:
The conceptual grouping of **Anatomy parts** within a component. This grouping alone does not establish a direct parent in HTML.

**Direct child**:
An element immediately inside its parent with no intervening wrapper. The Accordion trigger is a direct child of its heading.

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

### Options

**Option binding**:
The way a component option is expressed on a particular **Anatomy part** in HTML.

**Class binding**:
An **Option binding** in which a class represents an enabled option or a particular option value. An Accordion uses one modifier for a border and separate modifiers for the start and end icon positions.

**Presence binding**:
An **Option binding** in which an attribute’s presence enables the option. On an Accordion, data-allow-multiple enables multiple open panels even when its value is “false”.
