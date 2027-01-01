# Contributing

To work on the pack you need Node 22.18 or later and these commands:

```sh
npm install
npm run check    # build, then every test
npm run sheet    # redraw the README images
npm run dev      # documentation site on this machine, reloads after a change
npm run site     # build the documentation site into build/site/, and test it
npm run figma    # build the Figma plugin into build/figma/
```

The two commands for the site need its own packages first, which is covered under [The documentation site](#the-documentation-site).

## Add an icon

1. Define it first, in `definitions/<name>.json`. Say what it stands for (`standsFor`), when to choose it (`use`, in full sentences of 15 to 60 words, with the names of other icons in backticks), what the drawing must show, which part moves, and how it differs from the nearest icons (`not`). If there's already an icon that stands for that thing, add a tag to that one instead.
2. Then draw it in `illustrations/<name>.svg`, following the [drawing rules](#drawing-rules) below.
3. Draw it again, smaller, in `icons/<name>.svg`, for 16 to 47 px. If you leave this one out of a pull request, the illustration stands in for it until someone draws it, which has to happen before the next release. `npm run check` names the drawings that are still missing.
4. Compare it with the others. Run `npm run build && npm run sheet` to redraw the README images, then run `npm run dev` and look at your icon among the others on the first page of the site, in light and in dusk.
5. Commit the generated files with it. `npm run check` writes the modules in `src/gen/` again from the drawings and definitions, so add whatever changed there to the same commit. Don't edit those files by hand.

An icon shows a thing that can be drawn and that a figure would talk about. Arrows, menu symbols, actions such as "sort" and brand marks are outside this pack.

## Add a variant

A variant is the same thing in another state, from another side or with something added. If it's another thing, it gets an icon of its own. A map pin, for example, is not a variant of a map.

1. First check that the icon itself shows the plain thing. A part that tells a story, such as a nail under the hammer, belongs in a variant. A part can stay if the thing is hard to recognise without it, or if the meaning needs it. `bulb` is lit because it means an idea.
2. Name it after the icon plus what differs, in plain words, like `door-open`. A variant can have variants of its own, but at most two steps below the icon, as in `battery-low-charging`.
3. In its `.json` file, set `variantOf` to the icon and `differsBy` to `state`, `view` or `addition`, and leave out `area`. The other fields are the same as for an icon.
4. If a mark already says it all, set `mark` and you don't have to draw anything. `bell-off` is made that way, as the bell with the mark `off`. Otherwise draw it, and if only a state changes, keep the thing at the same size and in the same place where you can.

The marks are in `marks/`, where each one has a drawing in `marks/icons/` and another in `marks/illustrations/`. Marks are states, not actions. They have colours of their own, though `hue` turns a mark into the same tone as the drawing. A mark goes to the bottom right of an icon. If that corner holds a part the icon needs, set `markAt` in its `.json` file to `top-right`, `bottom-left` or `top-left`, and take the first of these that is free. The marks `off` and `dot` never move.

## Rename an icon

Rename its files and add the old name to `formerly` in the `.json` file. An icon has three files, the definition and the two drawings, while a variant that is made from a mark has only the `.json`. With `formerly` set, the old name keeps working in the code, the finished files and the Iconify sets. The draw.io libraries list only the new name. If the icon has variants, rename them too, along with their `variantOf`. A test fails if a released name disappears.

## Drawing rules

- An illustration has a canvas of 144 × 144. Leave about 5 units free on every side where the shape allows it, and never let a part reach over the edge.
- Shapes are filled and have no outline, so two parts that touch need different tones. Lines that are part of the thing, such as a cable, get round ends.
- Look at photographs of the thing before you start, and give each part the colour it has there.
- Write colours as names, never as hex values. A name is a colour and a tone, as in `blue.l` (light), `blue`, `blue.s` (shade) and `blue.d` (dark). All the names are in `src/theme.json`.
- Black parts are `black` where they touch the page and `ink` inside the drawing. `black` gets a little lighter on a dark page so that it stays visible, while `ink` doesn't change. Dark brown has the same kind of pair, `brown` and `umber`.
- Skin is `skin1` to `skin5`, and hair has names of its own, such as `black-hair`. The `skin` option changes the skin names, and hair that would be too close to a dark skin gets a darker colour. A thing that only has a similar colour gets another name, as an egg does with `shell`.
- To make a gap or a hole, draw a shape in the colour `page` over the parts it cuts, and the build cuts it out of them. If a gap must stay visible with `contrast: 'more'`, write `data-line=""` on it, and it becomes a line there.
- A body that is drawn as a thick line gets `data-area=""`, so that it is shaded like a filled shape.
- Exactly one element has `class="act"`, which is the part that would move when the thing is busy. It can be a group.
- Text in an illustration is a bar with `data-slot`, either a rectangle or a straight line, and its place is listed under `slots`. Don't write words in the drawing.
- People in illustrations have a face with eyes, brows and a mouth. Each head has hair of its own, and the skin tones are mixed across the pack.

And for the small drawing in `icons/`:

- The canvas is 24 × 24, with about half a unit free on every side.
- Keep the colours, the main shape and the moving part of the illustration, and drop whatever can't be seen at 16 px, text bars included.
- Draw for 24 px, then look at it at 16 px, in light and in dusk. If parts run together there, give them more room or take them out.
- People have no face at this size, so hair, a hat or a tool has to say who they are.
- A pale part at the edge may be hard to see on a white page, and that's fine. `contrast: 'more'` puts a line round it, and `npm test` checks that the line is dark enough.

## The documentation site

The documentation site is an [Astro](https://astro.build) project in `site/`. It needs Node 22.23.4 or newer. It also has packages of its own, so run `npm ci --prefix site` once before `npm run dev` or `npm run site`. Every push to `main` builds the site and runs its tests, and if they pass it goes online at [icons.figuratively.dev](https://icons.figuratively.dev).

The site has four kinds of page, all under `site/src/pages/`: the first page (`index.astro`), the guide (`use.astro`), the page of one area (`areas/[area].astro`) and the page of one icon (`icons/[name].astro`). Icons and illustrations share one wall with a switch between them, and `site/src/data/sets.json` has the sizes and texts of the two. Every page uses the layout `Shell.astro` in `site/src/layouts/`. The first page and the page of an icon also share the panel `Take.astro` in `site/src/components/`. The icons are read by `site/src/lib/pack.ts`.

On the first page, `site/src/scripts/words.js` finds the icons for a text by their names, tags and meanings, and `show.js` draws the result and writes the code for each tool. The page arrives with its example already drawn because the build runs the same two scripts. If a word should find an icon, that icon needs the word as a tag, and the earlier the tag comes, the more it counts. The example, the words that get skipped and the tools of the guide are all in `site/src/data/`.

## The Figma plugin

The Figma plugin is in `figma/`. To try it, run `npm run figma`. Then, in the Figma desktop app, go to "Plugins", then "Development", then "Import plugin from manifest", and pick `build/figma/manifest.json`.

## Release

1. Move the entries under "Unreleased" in `CHANGELOG.md` to the new version.
2. Run `npm version <version> --no-git-tag-version`, then `npm run released`, which records the names that later versions must keep. An alpha or another prerelease records none, so its names can still change.
3. Run `npm run check`. If it names drawings that are still missing in `icons/`, draw them first, because a release needs all of them. Then commit.
4. Publish a GitHub release with the tag `v<version>`. The `publish` workflow then tests the package and sends it to npm's staging area.
5. A maintainer approves the staged package on npm with 2FA, and only then can people install it.

## Sign off

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/), so please sign off each commit:

```sh
git commit -s
```
