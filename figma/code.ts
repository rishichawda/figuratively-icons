// Runs beside the document. The window (ui.ts) sends a drawing, and this places it.
figma.showUI(__html__, { width: 380, height: 560, themeColors: true });

figma.ui.onmessage = ({ name, svg }: { name: string; svg: string }) => {
  const icon = figma.createNodeFromSvg(svg);
  icon.name = name;
  icon.x = figma.viewport.center.x - icon.width / 2;
  icon.y = figma.viewport.center.y - icon.height / 2;
  figma.currentPage.selection = [icon];
  figma.notify(`Placed ${name}`);
};
