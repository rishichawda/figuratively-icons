<h1 align="center"><a href="assets/logo.dusk.svg#gh-dark-mode-only"><img src="assets/logo.dusk.svg#gh-dark-mode-only" alt="figuratively icons" width="400"></a><a href="assets/logo.light.svg#gh-light-mode-only"><img src="assets/logo.light.svg#gh-light-mode-only" alt="figuratively icons" width="400"></a></h1>

<p align="center">Icons and illustrations, drawn for apps, diagrams, docs and slides. There is one of each for every name, with a written definition that says what it stands for, when to use it and how it differs from the ones that look like it.</p>

<p align="center"><a href="https://icons.figuratively.dev">Find an icon</a> · <a href="#use-the-code">Use the code</a> · <a href="#variants-and-marks">Variants and marks</a> · <a href="#use-it-in-a-diagram">Diagrams</a> · <a href="#use-it-with-an-agent">Agents</a> · <a href="CONTRIBUTING.md">Contribute</a></p>

<p align="center"><a href="assets/icons.dusk.svg#gh-dark-mode-only"><img src="assets/icons.dusk.svg#gh-dark-mode-only" alt="A selection of the 700 icons, from people and vehicles to servers and signs." width="880"></a><a href="assets/icons.light.svg#gh-light-mode-only"><img src="assets/icons.light.svg#gh-light-mode-only" alt="A selection of the 700 icons, from people and vehicles to servers and signs." width="880"></a></p>

- 700 icons in 19 areas, such as people, work, transport, food, health, nature, energy and software
- Every name is drawn twice, as a simple **icon** for 16 to 47 px and as a detailed **illustration** for 48 px and up
- 199 variants that show an icon in another state, such as `door-open`, and 7 marks that you can put over any drawing
- Three themes, `light`, `dusk` and `mono`, each of them flat or with a soft shading
- People in five skin tones, mixed as drawn unless you pick one tone for everyone
- Plain SVG with no runtime dependency, and a component each for React, Vue and Svelte
- Ready-made sets for Mermaid, draw.io and Iconify tools

```sh
npm install figuratively-icons
```

## Icons and illustrations

| Set | Size on the page | For | Without a size |
|---|---|---|---|
| `icons` | 16 to 47 px | buttons, menus, lists | 24 px |
| `illustrations` | 48 px and larger | pages, slides, diagrams | 96 px |

Both sets use the same names, and you switch from one to the other by changing one word in the import. Below 48 px an illustration looks pale and its detail runs together, so use the icon there.

## Use a file

Every drawing is in the package as a finished SVG file, once for each of the themes `light`, `dusk` and `mono`. After the install you'll find them here:

```text
node_modules/figuratively-icons/dist/svg/icons/light/home.svg
node_modules/figuratively-icons/dist/svg/illustrations/light/home.svg
```

If your code imports a file, leave out `node_modules` and `dist` and write `figuratively-icons/svg/icons/light/home.svg`.

## Use the code

In an app, import the drawings you use. Only the ones you import end up in your bundle.

```js
import { svg } from 'figuratively-icons/draw';
import truck from 'figuratively-icons/icons/truck';
import truckLarge from 'figuratively-icons/illustrations/truck';

svg(truck);                                                // decoration, hidden from screen readers
svg(truckLarge, { theme: 'dusk', size: 144, title: 'Delivery' });
svg(truck, { hue: 'green' });                              // the whole drawing in one tone
```

| Option | Values | Does |
|---|---|---|
| `theme` | `light`, `dusk`, `mono` | the colours, for a light page, a dark page or in grey |
| `hue` | `blue`, `violet`, `green`, `rose`, `amber`, `steel` | one tone in place of the drawing's own colours |
| `skin` | `light`, `medium-light`, `medium`, `medium-dark`, `dark` | the same skin for every person and hand |
| `finish` | `flat`, `soft` | `soft` adds a slight shading |
| `contrast` | `more` | a darker line round pale parts, for `icons` on a light page |
| `mark` | see [Variants and marks](#variants-and-marks) | a small state over the drawing |
| `page` | a colour such as `#F6C453` | the ring round a `mark`, on a page that is not white or dark |
| `size`, `title` | px, text | the size, and the name for screen readers |

If you leave out `hue`, `skin` and `finish`, a drawing is flat and has the colours of the real thing. The gaps and holes in a drawing are open, and the page shows through them.

React, Vue and Svelte each have a component that takes the same options:

```jsx
import { Icon } from 'figuratively-icons/react'; // or /vue, /svelte
import truck from 'figuratively-icons/icons/truck';

<Icon icon={truck} size={20} title="Delivery" />
```

A size that comes from CSS, through a class or any other way, wins over `size`.

On a server or in a script you can ask for a drawing by its name instead. Keep in mind that this loads the whole library.

```js
import { svg, icons } from 'figuratively-icons';

svg('truck', { theme: 'dusk' });                           // the illustration
svg('truck', { set: 'icons' });                            // the icon
icons.truck.standsFor;                                     // the definition
```

### In a figure of your own

Some illustrations have bars where text would be. If your figure writes real text there, `shapes` gives you the shapes alone, without those bars. The `slots` of an illustration, such as `illustrations.truck.slots`, tell you where the text goes, and `paint(slot.fill, { theme })` gives you its colour. Icons have no slots, because they are too small for text.

Every drawing also has one part with the class `act`, which is the part that would move when the thing is busy. Animate that one and leave the rest still.

## Variants and marks

<p align="center"><a href="assets/variants.dusk.svg#gh-dark-mode-only"><img src="assets/variants.dusk.svg#gh-dark-mode-only" alt="First row: the adviser, the person and the bell, each followed by its variants. Second row: the truck and the database, plain and with each mark." width="880"></a><a href="assets/variants.light.svg#gh-light-mode-only"><img src="assets/variants.light.svg#gh-light-mode-only" alt="First row: the adviser, the person and the bell, each followed by its variants. Second row: the truck and the database, plain and with each mark." width="880"></a></p>

An icon shows the plain thing. A **variant** shows the same thing in another state, from another side or with something added. It has a name and a drawing of its own, and you use it like any other:

```js
svg('bell-ringing');
icons['bell-ringing'].variantOf;                           // 'bell'
```

A **mark** is a small state that your code puts over any drawing:

```js
svg('truck', { mark: 'check' });                           // check, clock, cross, dot, lock, off or warning
```

You can pass `mark` to the components in the same way. Mermaid, draw.io and the finished files have every variant, but they have a mark only where a variant uses one, such as `bell-off`.

## Use it in a diagram

### Mermaid

Register the icons once, then name them in the chart. If you're on Mermaid 13, you also need its own `@mermaid-js/plugin-icons`. Import its `icons` under another name, such as `plugin`, and call `await mermaid.registerPlugins([plugin])` before `registerIconPacks`.

```js
import mermaid from 'mermaid';
import icons from 'figuratively-icons/iconify/illustrations-light.json';

mermaid.registerIconPacks([{ name: 'figuratively', icons }]);
await mermaid.run();
```

```text
flowchart LR
  a@{ icon: "figuratively:database", label: "Orders", w: 96, h: 96 }
```

Each icon needs both `w` and `h`. With `h` alone, Mermaid 13 cuts the drawing off at the side.

The Iconify sets for small sizes are `iconify/icons-light.json`, `icons-dusk.json` and `icons-mono.json`.

### draw.io

Go to "File", then "Libraries", then "Open library from", then "Device", and pick `figuratively-light.xml`, `figuratively-dusk.xml` or `figuratively-mono.xml` from `node_modules/figuratively-icons/dist/drawio/`. In the classic interface, "Open library from" is in the "File" menu itself. The search in draw.io then finds the icons by their tags.

## Use it with an agent

`llms.txt` lists every icon with its definition, the variants under their icon and the marks at the end. Give that file to your agent and it can choose an icon by what it means. You'll find it in the installed package at `node_modules/figuratively-icons/dist/llms.txt`, next to `icons.json`, which has the same definitions as data.

## Look one up

On [icons.figuratively.dev](https://icons.figuratively.dev) you write a sentence and its words turn into drawings, which you can copy as one picture, as SVG or as code. Write just one word and it opens that icon, with its meaning, variants, marks and colours. All the icons are further down that page. A second page, the guide, shows the steps for the tool you work in.

## What's not in it

An icon here shows a thing that can be drawn and that a diagram or a slide would talk about. Arrows, menu symbols, actions such as "sort" and brand marks are outside the pack.

Is a thing you need missing? Open an issue and ask for it. If you'd like to draw it yourself, [CONTRIBUTING.md](CONTRIBUTING.md) tells you how.

## Versions

Every release has both drawings of every name. A new icon, variant or mark comes as a minor version, and an icon that is redrawn but keeps its meaning as a patch. When an icon gets a new name, you can still import it under the old one. [CHANGELOG.md](CHANGELOG.md) lists every change.

## Licence

The drawings and the code are under [Apache-2.0](LICENSE).
