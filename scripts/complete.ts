// Stops a release while a name has no drawing for small sizes. The publish workflow runs it.
import { incomplete, readIcons } from './data.ts';

const missing = incomplete(readIcons());
if (missing.length) {
  console.error(`No small drawing in icons/ for: ${missing.join(', ')}`);
  process.exitCode = 1;
}
