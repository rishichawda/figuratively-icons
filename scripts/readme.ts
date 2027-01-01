// Turns the README, in the file named after the command, into the one for npm. npm finds no files next to a README
// and shows both pictures of a "#gh-dark-mode-only" pair. The publish workflow runs it.
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2]!;
const { version, repository } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string; repository: { url: string } };
const page = repository.url.replace(/^git\+|\.git$/g, '');
const pictures = `${page.replace('github.com', 'raw.githubusercontent.com')}/v${version}`;
writeFileSync(file, readFileSync(file, 'utf8')
  .replace(/<a href="([^"#]+)#gh-dark-mode-only"><img [^>]*><\/a><a href="([^"#]+)#gh-light-mode-only"><img src="[^"]*"([^>]*)><\/a>/g, (_, dark: string, light: string, rest: string) =>
    `<a href="${pictures}/${light}"><picture><source media="(prefers-color-scheme: dark)" srcset="${pictures}/${dark}"><img src="${pictures}/${light}"${rest}></picture></a>`)
  .replace(/(\]\(|href=")(?!https:|#)([^)"]+)/g, `$1${page}/blob/v${version}/$2`));
