import type { LucideIcon } from '@lucide/angular';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Builds a Lucide icon as real SVG nodes (no innerHTML), for elements created outside Angular templates. */
export function iconSvg(doc: Document, icon: LucideIcon, size: number): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  const attrs: Record<string, string> = {
    viewBox: '0 0 24 24',
    width: String(size),
    height: String(size),
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    class: 'kd-ic',
    'aria-hidden': 'true',
  };
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const [tag, nodeAttrs] of icon.icon.node) {
    const child = doc.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(nodeAttrs)) child.setAttribute(key, String(value));
    svg.append(child);
  }
  return svg;
}
