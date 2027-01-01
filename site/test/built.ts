// The built site, as the tests read it. `npm run check` builds it first.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Icon, IconName } from '../../src/index.ts';

/** Every page and text file by path. */
export const files = (folder: string): Record<string, string> => Object.fromEntries(readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter(file => /\.(html|css|svg|txt|xml|js)$/.test(file)).map(file => [file.replaceAll('\\', '/'), readFileSync(join(folder, file), 'utf8')]));
export const local = files(fileURLToPath(new URL('../../build/site/', import.meta.url)));

/** What the first page knows about the icons. */
export const data = JSON.parse(/<script type="application\/json" id="data">(.*?)<\/script>/s.exec(local['index.html']!)![1]!) as {
  small: string[]; tries: string[]; sizes: number[]; marks: Record<string, string>;
  icons: Record<IconName, Pick<Icon, 'standsFor' | 'tags' | 'not' | 'variantOf'> & { skin?: true }>;
};
