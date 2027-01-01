import { llms } from '../../../scripts/llms.ts';
import { areas, icons, marks, written } from '../lib/pack.ts';

export const GET = () => new Response(llms(icons, written, marks, areas), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
