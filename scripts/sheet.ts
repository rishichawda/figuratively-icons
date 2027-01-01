// Draws the README's images: a selection of the icons on one sheet per theme, and some variants and marks on another.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CELL = 72, GAP = 18, COLUMNS = 16, ROWS = 15;

export async function files(): Promise<Record<string, string>> {
  const { MARKS, icons, svg } = await import('../src/index.ts');
  const { areas } = await import('./data.ts');
  type Name = keyof typeof icons;
  const order = Object.keys(areas);
  const names = Object.keys(icons) as Name[];
  const defaults = names.filter(name => !icons[name].variantOf).sort((a, b) => order.indexOf(icons[a].area) - order.indexOf(icons[b].area));
  // even steps through the areas, so that each one shows in proportion to its size
  const count = Math.min(defaults.length, COLUMNS * ROWS);
  const shown = Array.from({ length: count }, (_, i) => defaults[Math.floor(i * defaults.length / count)]!);
  const family = (name: string): Name[] => [name as Name, ...names.filter(other => icons[other].variantOf === name).flatMap(family)];
  const sheet = (rows: string[][]): string => {
    const at = (i: number): number => GAP + i * (CELL + GAP);
    const placed = rows.flatMap((row, y) => row.map((d, x) => d.replace('<svg xmlns="http://www.w3.org/2000/svg"', `<svg x="${at(x)}" y="${at(y)}"`)));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${at(COLUMNS)} ${at(rows.length)}">${placed.join('\n')}</svg>\n`;
  };
  return Object.fromEntries((['light', 'dusk'] as const).flatMap(theme => {
    const all = shown.map(name => svg(name, { theme, size: CELL }));
    return [
      [`assets/icons.${theme}.svg`, sheet(Array.from({ length: Math.ceil(all.length / COLUMNS) }, (_, y) => all.slice(y * COLUMNS, (y + 1) * COLUMNS)))],
      [`assets/variants.${theme}.svg`, sheet([
        // the icons with the most variants
        defaults.map(family).filter(own => own.length > 2).flat().slice(0, COLUMNS).map(name => svg(name, { theme, size: CELL })),
        (['truck', 'database'] as const).flatMap(name => [undefined, ...MARKS].map(mark => svg(name, { theme, mark, size: CELL }))),
      ])],
    ];
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = new URL('../', import.meta.url);
  mkdirSync(new URL('assets/', root), { recursive: true });
  for (const [path, text] of Object.entries(await files())) writeFileSync(new URL(path, root), text);
}
