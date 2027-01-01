// The files for search engines.
import { areas, names } from '../lib/pack.ts';

export const getStaticPaths = () => ['sitemap.xml', 'robots.txt'].map(file => ({ params: { file } }));
export const GET = ({ params, site }: { params: { file: string }; site: URL }) => {
  const home = new URL(import.meta.env.BASE_URL.replace(/\/?$/, '/'), site).href;
  return new Response(params.file === 'robots.txt' ? `User-agent: *\nAllow: /\n\nSitemap: ${home}sitemap.xml\n`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'use/', ...Object.keys(areas).map(area => `areas/${area}/`), ...names.map(name => `icons/${name}/`)].map(path => `<url><loc>${home}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
};
