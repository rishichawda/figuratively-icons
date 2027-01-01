import { paintCss } from '../lib/pack.ts';

export const GET = () => new Response(paintCss(), { headers: { 'content-type': 'text/css' } });
