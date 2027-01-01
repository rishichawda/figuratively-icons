/** A corner other than the bottom right one, where marks go unless the icon says otherwise. */
export type Corner = 'top-right' | 'bottom-left' | 'top-left';
export const CORNERS: Corner[] = ['top-right', 'bottom-left', 'top-left'];

/** A corner mark at the corner an icon asks for. Marks are drawn for the bottom right; the other corners are 11 units away on the 24 canvas and 90 on the 144 canvas. */
export function placed(mark: string, canvas: 24 | 144, at?: Corner): string {
  const across = canvas === 24 ? -11 : -90;
  return at ? `<g transform="translate(${at.includes('left') ? across : 0} ${at.includes('top') ? across : 0})">${mark}</g>` : mark;
}
