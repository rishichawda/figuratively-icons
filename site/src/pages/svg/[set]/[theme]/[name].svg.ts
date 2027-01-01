import { svg } from '../../../../../../src/index.ts';
import { SETS, THEMES, names, type IconName, type IconSet, type Theme } from '../../../../lib/pack.ts';

export const getStaticPaths = () => SETS.flatMap(set => THEMES.flatMap(theme => names.map(name => ({ params: { set, theme, name } }))));
export const GET = ({ params }: { params: { set: IconSet; theme: Theme; name: IconName } }) => new Response(svg(params.name, { set: params.set, theme: params.theme }), { headers: { 'content-type': 'image/svg+xml' } });
