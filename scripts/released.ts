// Records the names of a release, which later versions must keep. Run it after `npm version`.
import { readFileSync, writeFileSync } from 'node:fs';
import { readIcons } from './data.ts';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
const names = Object.entries(readIcons()).flatMap(([name, icon]) => [name, ...(icon.formerly ?? [])]).sort();
writeFileSync(new URL('../released.json', import.meta.url), `${JSON.stringify({ version, names }, null, 1)}\n`);
