// The guide: shows the part of the chosen tool. Without this script all parts are on the page, one after another.
import { $, keep, kept } from './tools.js';

const parts = [...document.querySelectorAll('.part')], links = [...document.querySelectorAll('.tools a')];
// one part is shown at a time, right under the choice, so the browser has nothing to scroll to
for (const part of parts) { part.dataset.tool = part.id; part.removeAttribute('id'); }
if (location.hash) scrollTo(0, 0);
function choose() {
  const asked = [location.hash.slice(1), kept('tool'), parts[0].dataset.tool].find(id => parts.some(part => part.dataset.tool === id));
  for (const part of parts) part.hidden = part.dataset.tool !== asked;
  for (const link of links) link.toggleAttribute('aria-current', link.hash === `#${asked}`);
  if (location.hash.slice(1) === asked) keep('tool', asked);
}
choose();
addEventListener('hashchange', choose);
// the choice is at the top, so the page stays where it is
for (const link of links) link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  history.pushState(null, '', link.hash);
  choose();
});
addEventListener('popstate', choose);

$('#words').addEventListener('input', event => {
  const words = $('#lettered text');
  words.setAttribute('font-size', '12');
  words.textContent = event.target.value;
  // wide words get smaller, so they stay inside the drawing
  const room = Number(words.dataset.max) / words.getComputedTextLength();
  if (room < 1) words.setAttribute('font-size', String(12 * room));
});
$('#play').addEventListener('click', () => {
  const part = $('#moving');
  part.classList.remove('playing');
  void part.offsetWidth; // starts the animation again
  part.classList.add('playing');
});
