// Writes the drawings, definitions, marks and theme as modules into src/gen/, one module per name and set,
// so that an app ships only the icons it imports and the types need no JSON.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { iconDrawing, readIcons, readMarks, type Entry, type MarkEntry } from './data.ts';

const main = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
const src = new URL('../src/', import.meta.url);
const out = new URL('gen/', src);
/** Only what differs is touched, because the dev server or a test may be reading these files. */
const put = (path: string, text: string): void => {
  const file = new URL(path, out);
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
};
const theme = readFileSync(new URL('theme.json', src), 'utf8');
const themeModule = (json: string): string => `export default ${json.trim()} as const;\n`;
// the geometry paints with the theme's module, so that one is written before the geometry is loaded
if (main) {
  for (const set of ['icons/', 'illustrations/']) mkdirSync(new URL(set, out), { recursive: true });
  put('theme.ts', themeModule(theme));
}
const { cut, fitted, strong } = await import('./shapes.ts');

/** The text of each module, by its path under src/gen/. */
export function modules(icons: Record<string, Entry>, marks: Record<string, MarkEntry>, theme: string): Record<string, string> {
  const names = Object.keys(icons);
  const old = names.flatMap(name => (icons[name]!.formerly ?? []).map((was): [string, string] => [was, name]));
  const union = (of: string[]): string => of.map(name => `'${name}'`).join(' | ') || 'never';
  /** Says which file an error in a drawing comes from. */
  const from = <T>(file: string, make: () => T): T => {
    try { return make(); } catch (error) { throw new Error(`${file}: ${(error as Error).message}`, { cause: error }); }
  };
  /** A drawing with its gaps cut, and with the lines of the contrast option where that differs. */
  const both = (own: string, canvas: 24 | 144, name: string, clear: boolean) => {
    const drawing = cut(own, clear), more = fitted(strong(own, canvas, name), canvas);
    return { drawing, ...(more !== drawing && { strong: more }) };
  };
  /** What a set draws for a name. Text has no room in the small one, so only an illustration has places for it. */
  const drawn = {
    icons: (name: string, icon: Entry) => ({ canvas: 24, ...both(iconDrawing(icon), 24, name, icon.mark !== undefined), markAt: icon.markAt }),
    illustrations: (name: string, { slots, drawing, mark, markAt }: Entry) => ({ canvas: 144, slots, ...both(drawing, 144, name, mark !== undefined), markAt }),
  };
  /** A mark keeps its ring, because nobody knows yet what it will lie on. */
  const marked = ({ small, drawing, corner }: MarkEntry) => {
    const own = { 24: small, 144: drawing };
    const more = ([24, 144] as const).map(canvas => [canvas, (own[canvas].match(/<[^>]*"page"[^>]*>/g) ?? []).join('') + strong(own[canvas], canvas)] as const).filter(([canvas, text]) => text !== own[canvas]);
    return { ...own, ...(more.length > 0 && { strong: Object.fromEntries(more) }), corner };
  };
  const sets = Object.keys(drawn) as (keyof typeof drawn)[];
  return {
    'theme.ts': themeModule(theme),
    'marks.ts': `/** A small state that goes over any icon. */\nexport type Mark = ${union(Object.keys(marks))};\n\n/** Each mark for both canvases. */\nexport const marks: Record<Mark, Record<24 | 144, string> & { strong?: Partial<Record<24 | 144, string>>; corner?: true }> = ${JSON.stringify(Object.fromEntries(Object.entries(marks).map(([name, mark]) => [name, from(`marks/${name}`, () => marked(mark))])))};\n`,
    ...Object.fromEntries(sets.flatMap(set => [
      ...names.map(name => [`${set}/${name}.ts`, `import type { Drawing } from '../../draw.ts';\n\nconst drawing: Drawing = ${JSON.stringify(from(`${set}/${name}`, () => drawn[set](name, icons[name]!)))};\nexport default drawing;\n`]),
      ...old.map(([was, name]) => [`${set}/${was}.ts`, `import drawing from './${name}.ts';\n\n/** @deprecated The icon is now named \`${name}\`. */\nexport default drawing;\n`]),
    ])),
    'icons.ts': `import type { Icon } from '../index.ts';
${sets.map((set, s) => names.map((name, i) => `import ${'ab'[s]}${i} from './${set}/${name}.ts';`).join('\n')).join('\n')}

export type IconName = ${union(names)};
/** Names from earlier versions. They still work. */
export type OldName = ${union(old.map(([was]) => was))};

export const renamed: Record<string, IconName> = ${JSON.stringify(Object.fromEntries(old))};
const definitions: Record<IconName, Omit<Icon, 'canvas' | 'slots' | 'drawing' | 'strong'>> = {
${names.map(name => {
    const { slots: _, drawing: __, small: ___, use: ____, markAt: _____, ...definition } = icons[name]!;
    return `  '${name}': ${JSON.stringify(definition)},`;
  }).join('\n')}
};
${sets.map((set, s) => `/** ${set === 'icons' ? 'For 16 to 47 px' : 'For 48 px and larger'}. */
export const ${set}: Record<IconName, Icon> = {
${names.map((name, i) => `  '${name}': { ...${'ab'[s]}${i}, ...definitions['${name}'] },`).join('\n')}
};`).join('\n')}
`,
  };
}

if (main) {
  const written = modules(readIcons(), readMarks(), theme);
  for (const path of readdirSync(out, { recursive: true, encoding: 'utf8' }).map(file => file.replaceAll('\\', '/'))) {
    if (path.endsWith('.ts') && !(path in written)) rmSync(new URL(path, out));
  }
  for (const [path, text] of Object.entries(written)) put(path, text);
}
