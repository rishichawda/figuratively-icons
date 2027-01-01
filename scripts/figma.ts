// Builds the Figma plugin into build/figma/. In Figma: Plugins, Development, Import plugin from manifest.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const from = new URL('../figma/', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, from), 'utf8');

async function bundled(file: string): Promise<string> {
  const result = await build({ entryPoints: [fileURLToPath(new URL(file, from))], bundle: true, minify: true, charset: 'utf8', format: 'iife', target: 'es2017', write: false, logLevel: 'error' });
  return result.outputFiles[0]!.text;
}

/** The text of each file of the plugin. Figma takes the window as one HTML file, so its script is inside. */
export async function plugin(): Promise<Record<string, string>> {
  const script = await bundled('ui.ts');
  return { 'manifest.json': read('manifest.json'), 'code.js': await bundled('code.ts'), 'ui.html': read('ui.html').replace('{{script}}', () => script) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const out = new URL('../build/figma/', import.meta.url);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const [file, text] of Object.entries(await plugin())) writeFileSync(new URL(file, out), text);
}
