import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { compile } from 'svelte/compiler';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Icon as ReactIcon } from '../src/react.ts';
import { Icon as VueIcon } from '../src/vue.ts';
import icon from '../src/gen/icons/truck.ts';
import illustration from '../src/gen/illustrations/truck.ts';
import { svg, type Drawing, type SvgOptions } from '../src/draw.ts';

const cases: [Drawing, SvgOptions][] = [icon, illustration].flatMap(truck => ([{}, { theme: 'dusk', hue: 'green', size: 40, title: 'Salt & <pepper>' }, { mark: 'check', page: '#F6C453', contrast: 'more' }, { skin: 'dark', finish: 'soft' }] as SvgOptions[]).map((options): [Drawing, SvgOptions] => [truck, options]));
/** The parts of an <svg> that matter, whatever order or spacing a framework writes them in. */
const read = (markup: string): { attributes: string[]; content: string } => {
  const [, attributes, content] = /<svg([^>]*)>(.*)<\/svg>/s.exec(markup)!;
  return { attributes: [...attributes!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => `${m[1]}=${m[2]}`).filter(a => !a.startsWith('xmlns')).sort(), content: content!.replace(/<!--.*?-->/g, '') };
};

test('the React component draws what svg() draws, and passes other attributes on', () => {
  for (const [truck, options] of cases) assert.deepEqual(read(renderToStaticMarkup(createElement(ReactIcon, { icon: truck, ...options }))), read(svg(truck, options)));
  assert.match(renderToStaticMarkup(createElement(ReactIcon, { icon, className: 'big' })), /class="big"/);
  assert.match(renderToStaticMarkup(createElement(ReactIcon, { icon, width: '1em', height: '1em' })), /width="1em" height="1em"/);
});

test('the Vue component draws what svg() draws, and passes other attributes on', async () => {
  for (const [truck, options] of cases) assert.deepEqual(read(await renderToString(createSSRApp({ render: () => h(VueIcon, { icon: truck, ...options }) }))), read(svg(truck, options)));
  assert.match(await renderToString(createSSRApp({ render: () => h(VueIcon, { icon, class: 'big', width: '1em' }) })), /width="1em".*class="big"|class="big".*width="1em"/);
});

test('the Svelte component draws what svg() draws, and passes other attributes on', async () => {
  const result = await build({
    stdin: { contents: "export { Icon } from 'figuratively-icons/svelte'; export { render } from 'svelte/server';", resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{ name: 'svelte', setup: b => b.onLoad({ filter: /\.svelte$/ }, async ({ path }) => ({ contents: compile((await import('node:fs')).readFileSync(path, 'utf8'), { generate: 'server', filename: path }).js.code })) }],
  });
  const { Icon, render } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0]!.contents).toString('base64')}`) as { Icon: unknown; render: (component: unknown, options: { props: object }) => { body: string } };
  for (const [truck, options] of cases) assert.deepEqual(read(render(Icon, { props: { icon: truck, ...options } }).body), read(svg(truck, options)));
  assert.match(render(Icon, { props: { icon, class: 'big', width: '1em' } }).body, /width="1em".*class="big"|class="big".*width="1em"/);
});
