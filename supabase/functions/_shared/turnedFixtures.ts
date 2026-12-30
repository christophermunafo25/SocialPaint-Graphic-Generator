// A tree drawn upright, as Figma's API sends it once somebody has turned
// layers in it. The API gives a layer's transform relative to the node that
// holds it, its size from before any turn, and its box as the one round it on
// the page. test/fidelity has no real frame with a turned one in it.

import type { FigmaNode } from "./extract.ts";
import { IDENTITY, multiply, type Matrix } from "./figmaVector.ts";

type Box = NonNullable<FigmaNode["absoluteBoundingBox"]>;

/** `turns` is how far each layer is turned in the node that holds it, in
 * degrees clockwise by id. The layers in `flips` are mirrored left to right
 * first. Both happen round the middle of the layer. */
export function turned(
  node: FigmaNode,
  turns: Record<string, number>,
  flips: string[] = [],
  holder = { x: 0, y: 0, around: IDENTITY },
): FigmaNode {
  const { x, y, width, height } = node.absoluteBoundingBox!;
  const radians = ((turns[node.id] ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const side = flips.includes(node.id) ? -1 : 1;
  const steps: Matrix[] = [
    [1, 0, 0, 1, x - holder.x + width / 2, y - holder.y + height / 2],
    [side * cos, side * sin, -sin, cos, 0, 0],
    [1, 0, 0, 1, -width / 2, -height / 2],
  ];
  const own = steps.reduce(multiply);
  const around = multiply(holder.around, own);
  const onPage = (box: Box): Box => {
    const corners = [
      [box.x - x, box.y - y],
      [box.x - x + box.width, box.y - y],
      [box.x - x, box.y - y + box.height],
      [box.x - x + box.width, box.y - y + box.height],
    ].map(([left, top]) => multiply(around, [1, 0, 0, 1, left, top]));
    const [xs, ys] = [corners.map((c) => c[4]), corners.map((c) => c[5])];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  };
  const { absoluteRenderBounds: inks, children } = node;
  return {
    ...node,
    size: { x: width, y: height },
    relativeTransform: [
      [own[0], own[2], own[4]],
      [own[1], own[3], own[5]],
    ],
    absoluteBoundingBox: onPage(node.absoluteBoundingBox!),
    ...(inks ? { absoluteRenderBounds: onPage(inks) } : {}),
    ...(children
      ? { children: children.map((c) => turned(c, turns, flips, { x, y, around })) }
      : {}),
  };
}
