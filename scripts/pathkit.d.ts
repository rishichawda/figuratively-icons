// The part of pathkit-wasm that shapes.ts uses. The package brings no types.
declare module 'pathkit-wasm' {
  type Op = { readonly value: number };
  export interface Path {
    copy(): Path;
    op(other: Path, how: Op): Path;
    stroke(options: { width: number; cap: Op; join: Op }): Path;
    transform(...matrix: [number, number, number, number, number, number, number, number, number]): Path;
    getBounds(): { fLeft: number; fTop: number; fRight: number; fBottom: number };
    getFillTypeString(): 'nonzero' | 'evenodd';
    toSVGString(): string;
  }
  export default function pathkit(options: { locateFile: (file: string) => string }): Promise<{
    FromSVGString(d: string): Path;
    PathOp: Record<'UNION' | 'INTERSECT' | 'DIFFERENCE', Op>;
    StrokeCap: Record<'BUTT' | 'ROUND', Op>;
    StrokeJoin: Record<'MITER' | 'ROUND', Op>;
  }>;
}
