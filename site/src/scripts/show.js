// Turns what was found into markup and code. Returns strings only, so the build draws the first view with the same functions.
import { applyPaint } from '../../../src/paint.ts';
import { placed } from '../../../src/place.ts';

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const root = (icons, name) => (icons[name].variantOf ? root(icons, icons[name].variantOf) : name);
/** The two sets: the canvas, the size in code, and what the ids of their shapes start with. `strong` is for a drawing with more contrast, `over` for a mark on it. */
const SETS = { icons: { canvas: 24, size: 24, name: 's', mark: 'n', strong: 'x', over: 'o' }, illustrations: { canvas: 144, size: 96, name: 'd', mark: 'm', strong: 'y', over: 'p' } };
/** The set that an address asks for. */
const setOf = address => (new URL(address).searchParams.get('set') === 'icons' ? 'icons' : 'illustrations');
/** The same address with the set in it. The illustrations come first, so they are not named. */
function withSet(address, set) {
  const url = new URL(address);
  if (set === 'icons') url.searchParams.set('set', set); else url.searchParams.delete('set');
  return url.href;
}
/** The text that a link asks for, such as #bell or #say=…, or undefined if it asks for none. */
function textOf(address, icons) {
  const hash = new URL(address).hash.slice(1);
  return Object.hasOwn(icons, hash) ? hash.replace(/-/g, ' ') : new URLSearchParams(hash).get('say') ?? undefined;
}
/** The start of a drawing. */
const open = (set = 'illustrations', size) => `<svg class="art${set === 'icons' ? ' small' : ''}" viewBox="0 0 ${SETS[set].canvas} ${SETS[set].canvas}"${size ? ` width="${size}" height="${size}"` : ''} aria-hidden="true">`;
/** A drawing whose shapes are already on the page. `at` is the corner that the icon asks for, if the mark is one that stands in a corner. */
const again = (name, mark, set = 'illustrations', at) => `${open(set)}<use href="#${SETS[set].name}-${name}"/>${mark ? placed(`<use href="#${SETS[set].mark}-${mark}"/>`, SETS[set].canvas, at) : ''}</svg>`;
/** The paint names of a drawing on the page, which asks for its colours as CSS variables. */
const named = shapes => shapes.replace(/var\(--i-([a-z0-9-]+?)(?:-([lsde]))?\)/g, (_, family, tone) => (tone ? `${family}.${tone}` : family));
/** A drawing on the page in the chosen colours and finish, painted by the package itself. Without a choice it stays as it is, and CSS gives the colours. */
const dressed = (shapes, { theme, hue, skin, finish, contrast }) => (hue || skin || finish ? applyPaint(named(shapes), { theme, hue, skin, soft: finish === 'soft', contrast: Boolean(contrast) }) : shapes);
/** The choices that change something: mono has no colours, one tone covers the skin, and a dark page needs no lines round pale parts. */
const counted = ({ hue, skin, finish, contrast, mark }, theme) => ({
  ...(hue && theme !== 'mono' && { hue }), ...(skin && !hue && theme !== 'mono' && { skin }), ...(finish && { finish }), ...(contrast && theme !== 'dusk' && { contrast }), ...(mark && { mark }),
});
/** An icon and everything below it. */
const family = (icons, name) => [name, ...Object.keys(icons).filter(other => icons[other].variantOf === name).flatMap(other => family(icons, other))];

/** Lies under the text field with the same text, and carries the drawings. `art(name, mark, set)` draws one. */
function mirror(text, hits, art) {
  let html = '', at = 0;
  for (const { start, end, icons } of hits) {
    const phrase = text.slice(start, end), [first] = /^\S+/.exec(phrase);
    html += `${escape(text.slice(at, start))}<b><i>${escape(first)}${art(icons[0])}</i>${escape(phrase.slice(first.length))}</b>`;
    at = end;
  }
  return `${html}${escape(text.slice(at))}\n`;
}

/** The figure for a sentence, as one drawing: what is on the page is what gets copied. */
function picture(steps, drawing) {
  const column = Math.max(176, ...steps.map(({ word }) => 24 + 12 * word.length));
  const middle = i => column * (i + 0.5);
  return `<svg class="art" viewBox="0 0 ${column * steps.length} 192" role="img" aria-label="${escape(steps.map(({ word }) => word).join(', '))}">${
    steps.slice(1).map((_, i) => `<line x1="${middle(i)}" y1="72" x2="${middle(i + 1)}" y2="72" stroke="var(--i-steel)" stroke-width="5"/>`).join('')}${
    steps.map(({ name, word }, i) => `<g class="step" transform="translate(${middle(i) - 72} 0)">${drawing(name)}</g><text x="${middle(i)}" y="178" text-anchor="middle" font-family="Gabarito, Figtree, sans-serif" font-size="22" font-weight="600" fill="var(--ink)">${escape(word)}</text>`).join('')}</svg>`;
}

// a drawing on these buttons is smaller than 48 px
/** Other icons to draw a word with: what else the word means, then the variants. */
const others = ({ icons: found }, name, icons) => [...new Set([...found, ...family(icons, root(icons, name))])].filter(other => other !== name);
const swap = (at, word, name, art) => `<button type="button" data-at="${at}" data-swap="${name}" aria-label="Draw ${escape(word)} as ${name}" title="${name}">${art(name, undefined, 'icons')}</button>`;
const leftOut = hits => (hits.length ? `<p class="left">Left out: ${hits.map(({ word, at }) => `<button type="button" data-back="${at}" aria-label="Put ${escape(word)} back">${escape(word)}</button>`).join(' ')}</p>` : '');

/** Several words. A step is `{ at, name, word, hit }`, with `at` its place among all words found. */
function row(steps, left, { icons, art, drawing, theme }) {
  return `<div class="figure" role="group" aria-label="Your picture" tabindex="0"><div class="drawn" data-theme="${theme}">${picture(steps, drawing)}<ol style="grid-template-columns: repeat(${steps.length}, 1fr)">${
    steps.map(({ at, name, word, hit }) => `<li>${others(hit, name, icons).slice(0, 3).map(other => swap(at, word, other, art)).join('')}<button type="button" class="out" data-leave="${at}" aria-label="Leave out ${escape(word)}" title="Leave out">×</button></li>`).join('')}</ol></div></div>${leftOut(left)}`;
}

/** The marks to put on an icon, as one choice. `at(mark)` is the corner where the icon wants it. */
const marked = (name, { marks, art, mark = '', at = () => undefined }) => Object.entries({ '': 'no mark', ...marks }).map(([m, says]) =>
  `<label title="${capital(escape(says))}"><input type="radio" name="mark" value="${m}"${m === mark ? ' checked' : ''}${at(m) ? ` data-at="${at(m)}"` : ''}>${art(name, m || undefined, 'icons')}${m || 'none'}</label>`).join('');

/** An icon and all its variants, as links. Nothing for an icon that stands alone. */
function variants(name, { icons, art, folder, current = 'true' }) {
  const all = family(icons, root(icons, name));
  return all.length > 1 ? all.map(other => `<a href="${folder}${other}/"${other === name ? ` aria-current="${current}"` : ''}>${art(other)}${other}</a>`).join('') : '';
}

/** The drawing that can be taken, large. One of the small set also stands beside it in its real sizes. */
const stage = (shapes, { set, theme, sizes = [] }) => `<div class="drawn" data-theme="${theme}" data-set="${set}">${open(set)}${shapes}</svg>${
  set === 'icons' ? `<span class="sizes">${sizes.map(size => `${open(set, size)}${shapes}</svg>`).join('')}</span>` : ''}</div>`;

/** One word: its icon, what it means, and what else the word can be. */
function one({ at, name, word, hit }, left, { icons, art, drawing, theme, mark, set = 'illustrations', sizes, folder = 'icons/' }) {
  const icon = icons[name], all = family(icons, root(icons, name));
  const unlike = Object.entries(icon.not).slice(0, 2).map(([other, why]) => `<p>Unlike <a href="${folder}${other}/">${other}</a>: ${escape(why)}.</p>`).join('');
  const also = others(hit, name, icons).filter(other => !all.includes(other)).slice(0, 6);
  return `<div class="see">${stage(drawing(name, mark, set), { set, theme, sizes })}
<div class="means"><h2 id="name" tabindex="-1">${name}</h2><p><strong>${capital(escape(icon.standsFor))}</strong></p>${unlike}<p><a href="${folder}${name}/">When to use ${name}</a></p>
${also.length ? `<div class="also"><span>"${escape(word)}" could also be</span>${also.map(other => swap(at, word, other, art)).join('')}</div>` : ''}${leftOut(left)}</div></div>`;
}

/** The icons to light on the wall. A word that is no icon's own name lights all icons it can be. */
function lit(steps, icons) {
  const [{ name, word, hit } = {}] = steps;
  const wide = steps.length === 1 && name !== word.toLowerCase().replace(/[\s-]+/g, '-');
  return new Set((wide ? [name, ...hit.icons] : steps.map(step => step.name)).map(own => root(icons, own)));
}

const nothing = text => `<div class="nothing"><h2>No icon for "${escape(text.trim().replace(/\s+/g, ' '))}" yet</h2><p>Another word for the same thing might work. Or browse all the icons below.</p><button class="button" type="button" data-try="">Clear</button></div>`;
const start = tries => `<div class="nothing"><h2>Type a word or a whole sentence</h2>${tries.length ? '<p>Or try one of these to see how it works.</p>' : ''}<div class="buttons">${tries.map(text => `<button class="button" type="button" data-try="${escape(text)}">${escape(text)}</button>`).join('')}</div></div>`;

const RESERVED = /^(break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|finally|for|function|if|implements|import|in|instanceof|interface|let|new|null|package|private|protected|public|return|static|super|switch|this|throw|true|try|typeof|var|void|while|with|yield|await)$/;
/** A name for the icon in code: doorOpen for door-open. */
function variable(name) {
  const camel = name.replace(/-(.)/g, (_, letter) => letter.toUpperCase());
  return RESERVED.test(camel) ? `${camel}Icon` : camel;
}
/** What a visitor can choose for one drawing, in the order of the code. */
const CHOICES = ['hue', 'skin', 'finish', 'contrast', 'mark'];
const quote = text => `'${text.replace(/[\\']/g, '\\$&')}'`;
/** What a visitor typed, safe inside any of the languages below. */
const plain = text => text.replace(/[^\p{L}\p{N}\s'’-]/gu, '');

/** The code that draws the steps with a tool. `drawn` is the finished SVG, for when no file of the package has it. */
function code(tool, steps, theme, drawn = '', set = 'illustrations') {
  const { size } = SETS[set];
  const single = steps.length === 1;
  const title = ({ word }) => capital(plain(word));
  const chosen = step => [...(theme === 'light' ? [] : [['theme', theme]]), ...CHOICES.filter(key => step[key]).map(key => [key, step[key]])];
  /** The finished files and the other tools have each drawing in its own colours only. */
  const changed = steps.some(step => CHOICES.some(key => step[key]));
  const imports = [...new Set(steps.map(({ name }) => `import ${variable(name)} from 'figuratively-icons/${set}/${name}';`))].join('\n');
  const element = (step, bound) => `<Icon ${bound('icon', variable(step.name))} ${bound('size', size)}${chosen(step).map(([key, value]) => ` ${key}="${value}"`).join('')}${single ? ` title="${title(step)}"` : ''} />`;
  const list = (bound, indent, attribute) => (single ? `${indent}${element(steps[0], bound)}` : `${indent}<ol ${attribute}="figure">\n${steps.map(step => `${indent}  <li>${element(step, bound)} ${plain(step.word)}</li>`).join('\n')}\n${indent}</ol>`);
  const braces = (key, value) => `${key}={${value}}`, colon = (key, value) => `:${key}="${value}"`;
  switch (tool) {
    case 'react': return `import { Icon } from 'figuratively-icons/react';\n${imports}\n\n${single ? list(braces, '', 'className') : `export const Figure = () => (\n${list(braces, '  ', 'className')}\n);`}`;
    case 'vue': return `<script setup>\nimport { Icon } from 'figuratively-icons/vue';\n${imports}\n</script>\n\n<template>\n${list(colon, '  ', 'class')}\n</template>`;
    case 'svelte': return `<script>\n  import { Icon } from 'figuratively-icons/svelte';\n  ${imports.replace(/\n/g, '\n  ')}\n</script>\n\n${list(braces, '', 'class')}`;
    case 'javascript': {
      const call = step => `svg(${variable(step.name)}, { ${[...chosen(step), ['size', size], ['title', title(step)]].map(([key, value]) => `${key}: ${typeof value === 'number' ? value : quote(value)}`).join(', ')} })`;
      return `import { svg } from 'figuratively-icons/draw';\n${imports}\n\n${single ? `${call(steps[0])};` : `const figure = [\n${steps.map(step => `  ${call(step)},`).join('\n')}\n];`}`;
    }
    case 'html': return changed ? drawn : steps.map(step => `<img src="node_modules/figuratively-icons/dist/svg/${set}/${theme}/${step.name}.svg" width="${size}" height="${size}" alt="${title(step)}">`).join('\n');
    case 'mermaid': {
      const id = i => (i < 26 ? String.fromCharCode(97 + i) : `n${i}`);
      const lost = changed ? '%% Mermaid only has the original drawing: its own colours, flat, no mark\n' : '';
      const large = set === 'icons' ? '%% This is the illustration, because 96 px is too large for the small icon\n' : '';
      return `${lost}${large}flowchart LR\n${steps.map(({ name, word }, i) => `  ${id(i)}@{ icon: "figuratively:${name}", label: "${plain(word)}", w: 96, h: 96 }`).join('\n')}${single ? '' : `\n  ${steps.map((_, i) => id(i)).join(' --> ')}`}`;
    }
    default: throw new RangeError(`no code for ${tool}`);
  }
}

export { SETS, setOf, withSet, textOf, open, again, dressed, counted, variable, root, family, mirror, picture, row, marked, variants, stage, one, lit, nothing, start, leftOut, code };
