import { files } from '../../lib/pack.ts';

export const getStaticPaths = () => Object.keys(files).map(file => ({ params: { file } }));
export const GET = ({ params }: { params: { file: keyof typeof files } }) => new Response(`<svg xmlns="http://www.w3.org/2000/svg">${files[params.file]()}</svg>\n`, { headers: { 'content-type': 'image/svg+xml' } });
