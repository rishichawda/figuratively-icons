// What an agent needs to choose an icon and draw it. Apart from the other formats because the documentation
// site bundles it, and so it gets the texts and reads no files.
import type { Icon } from '../src/index.ts';

export function llms(all: Record<string, Icon>, written: Record<string, { use: string }>, marks: Record<string, { standsFor: string }>, areas: Record<string, string>): string {
  const entries = Object.entries(all);
  const defaults = entries.filter(([, icon]) => icon.variantOf === undefined);
  /** An icon, and below it its variants, each a step further in. */
  const lines = ([name, icon]: [string, Icon], step = ''): string => {
    const not = Object.entries(icon.not).map(([other, why]) => `${other} (${why})`).join('; ');
    return [
      `${step}- ${name}: ${icon.standsFor}. ${written[name]!.use} Tags: ${icon.tags.join(', ')}.${not && ` Differs from ${not}.`}${icon.variantOf ? ` Variant of ${icon.variantOf} (${icon.differsBy}).` : ''}`,
      ...entries.filter(([, other]) => other.variantOf === name).map(entry => lines(entry, `${step}  `)),
    ].join('\n');
  };
  return `# figuratively icons

> ${defaults.length} SVG icons and illustrations, plus ${entries.length - defaults.length} variants of them, for apps, diagrams, docs and slides. Each name has a single meaning, listed below, and comes in two drawings.

- Choose an icon by what it means, because a name alone can mislead. If two icons look close, read how they differ.
- An icon shows the plain thing. Its variants are listed under it and show it in another state, from another side or with something added. Each variant has a name of its own, and you use it like any other icon.
- If no variant fits, you can put a mark over any icon: \`svg('truck', { mark: 'check' })\`. The marks are at the end of this list. Mermaid, draw.io and the finished files have the variants, but no other icons with marks.
- Every name comes in two sets. The set \`icons\` has simple drawings for 16 to 47 px: buttons, menus, lists. The set \`illustrations\` has full drawings for 48 px and larger: pages, slides, diagrams. Pick the set by the size the drawing will have on the page.
- Put a label next to the drawing.
- Finished files: \`figuratively-icons/svg/<set>/<theme>/<name>.svg\`. Themes: light, dusk, mono.
- From code: \`import { svg } from 'figuratively-icons'; svg('truck', { theme: 'dusk', hue: 'green', size: 96, title: 'Delivery' })\` gives the illustration, and \`svg('truck', { set: 'icons' })\` the icon.
- Without any options, a drawing is flat and has the colours of the real thing. \`hue\` (blue, violet, green, rose, amber, steel) turns the whole drawing into one tone. \`skin\` (light, medium-light, medium, medium-dark, dark) gives every person the same skin. \`finish: 'soft'\` adds a slight shading. \`contrast: 'more'\` puts a darker line round pale parts of the set \`icons\` on a light page.
- One drawing in an app: \`import truck from 'figuratively-icons/icons/truck'\` or \`import truck from 'figuratively-icons/illustrations/truck'\`, then \`import { svg } from 'figuratively-icons/draw'; svg(truck)\`. Without a size, an icon is 24 px and an illustration 96 px.
- There are no arrows, menu symbols, actions or brand marks.

${Object.entries(areas).map(([area, title]) => `## ${title}\n\n${defaults.filter(([, icon]) => icon.area === area).map(entry => lines(entry)).join('\n')}`).join('\n\n')}

## Marks

${Object.entries(marks).map(([name, mark]) => `- ${name}: ${mark.standsFor}.`).join('\n')}
`;
}
