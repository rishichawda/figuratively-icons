import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

const root = fileURLToPath(new URL('../', import.meta.url));
const { homepage } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const address = new URL(homepage);

/** While the site is served, a changed drawing or definition is written into the package's modules, which the pages import. */
const icons = {
  name: 'icons',
  hooks: {
    'astro:server:setup'({ server }) {
      const sources = ['icons', 'illustrations', 'marks', 'definitions'].map(folder => root + folder);
      server.watcher.add(sources);
      let wait;
      server.watcher.on('all', (_, file) => {
        if (!sources.some(folder => file.startsWith(folder + sep))) return;
        clearTimeout(wait);
        wait = setTimeout(() => {
          try { execFileSync(process.execPath, [`${root}scripts/generate.ts`], { stdio: ['ignore', 'ignore', 'inherit'] }); } catch { console.error('The icons could not be read. The pages show the last good version.'); }
        }, 200);
      });
    },
  },
};

export default defineConfig({
  site: address.origin,
  base: address.pathname,
  outDir: '../build/site',
  trailingSlash: 'always',
  // copying a figure as a picture reads the typeface from the style sheet's file
  build: { inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  server: { port: Number(process.env.PORT ?? 4330) },
  // the pages show the package's icons, which are outside this folder
  vite: { server: { fs: { allow: ['..'] } } },
  integrations: [icons],
});
