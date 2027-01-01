// The licence of each typeface, which its terms ask for beside the font files.
import figtree from '@fontsource/figtree/LICENSE?raw';
import gabarito from '@fontsource/gabarito/LICENSE?raw';

export const getStaticPaths = () => [['figtree', figtree], ['gabarito', gabarito]].map(([font, text]) => ({ params: { font }, props: { text } }));
export const GET = ({ props }: { props: { text: string } }) => new Response(props.text, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
