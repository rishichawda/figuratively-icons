// The page of one area: the switch between the sets.
import { setOf, withSet } from './show.js';
import { $, carry } from './tools.js';

const sets = $('#sets').elements;
$('#sets').addEventListener('change', () => {
  history.replaceState(null, '', withSet(location.href, sets.set.value));
  carry(sets.set.value);
});
// a browser may put back the choice of an earlier visit, and the address decides
sets.set.value = setOf(location.href);
carry(sets.set.value);
