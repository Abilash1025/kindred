// Folded paper materials for the heart and its trails. Build these once, at
// double the size of the closest letter, so shadows aren't blurred per frame.
const palette = [
  ['#c0385c', '#931036', '#610925'],
  ['#a72950', '#751232', '#480d25'],
  ['#e66780', '#b53153', '#811337'],
  ['#ed93a5', '#d4627d', '#9d2346'],
  ['#ffdcd9', '#f2acb0', '#c16d77'],
  ['#fff4ef', '#f8c4c2', '#da929a'],
  ['#41415a', '#262942', '#101326'],
];

function paper(color: string[], heart = false): HTMLCanvasElement {
  const surface = document.createElement('canvas');
  surface.width = 300;
  surface.height = 236;
  const ctx = surface.getContext('2d')!;
  ctx.translate(150, 118);
  const [light, mid, dark] = color;
  const gradient = (from: string, to: string, x: number, y: number) => {
    const fill = ctx.createLinearGradient(-x, -y, x, y);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    return fill;
  };
  const fold = (path: string, fill: CanvasGradient | string, shadow = 0) => {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = 'rgba(44,1,19,.52)';
      ctx.shadowOffsetY = shadow * 0.63;
      ctx.shadowBlur = shadow;
    }
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
    ctx.restore();
  };
  if (heart) {
    const shape = 'M0 82 L-83 -2 C-135 -63 -42 -128 0 -63 C42 -128 135 -63 83 -2Z';
    fold(shape, gradient(light, dark, 35, 81), 13);
    fold('M0 82 L-83 -2 C-135 -63 -42 -128 0 -63Z', gradient(light, mid, 0, 78));
    fold('M0 82 L-83 -2 L0 5Z', gradient(mid, dark, 0, 76));
    fold('M0 82 L83 -2 L0 5Z', gradient(mid, dark, 38, 52));
  } else {
    fold('M-100 -65 H100 V66 H-100Z', dark, 19);
    fold('M-100 -65 H100 V65 H-100Z', gradient(light, dark, 84, 80));
    fold('M-100 -65 L-7 11 L-100 65Z', gradient(mid, light, 88, -40));
    fold('M100 -65 L7 11 L100 65Z', gradient(mid, dark, 68, 84));
    fold('M-100 65 L-7 -3 Q0 -9 7 -3 L100 65Z', gradient(mid, dark, -25, 95), 3);
    fold('M-100 -65 L-8 16 Q0 22 8 16 L100 -65Z', gradient(light, mid, 20, 43), 10);
    ctx.strokeStyle = 'rgba(255,250,240,.38)';
    ctx.lineWidth = 1.6;
    ctx.stroke(new Path2D('M-100 62 V-65 H100 M-98 -63 L-8 14 Q0 20 8 14 L98 -63'));
  }
  // Fine fibre texture, reproducible across renders.
  const pixels = ctx.getImageData(0, 0, surface.width, surface.height);
  const rgba = pixels.data;
  let seed = 671;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 248) continue;
    seed = (seed * 16807) % 2147483647;
    const grain = 14 * (seed / 2147483647 - 0.5);
    for (let c = 0; c < 3; c++) rgba[i + c] += grain;
  }
  ctx.putImageData(pixels, 0, 0);
  return surface;
}

// Downsample the folds once so distant mail keeps smooth edges while turning.
function halfSize(source: HTMLCanvasElement) {
  const small = document.createElement('canvas');
  small.width = Math.round(source.width / 2);
  small.height = Math.round(source.height / 2);
  small.getContext('2d')!.drawImage(source, 0, 0, small.width, small.height);
  return small;
}

// An immutable bitmap can be reused by the compositor without resynchronizing
// the source canvas for every envelope on every frame.
function freeze(surface: HTMLCanvasElement): HTMLCanvasElement | ImageBitmap {
  if (typeof OffscreenCanvas === 'undefined') return surface;
  const buffer = new OffscreenCanvas(surface.width, surface.height);
  const ctx = buffer.getContext('2d');
  if (!ctx) return surface;
  ctx.drawImage(surface, 0, 0);
  return buffer.transferToImageBitmap();
}

export function makeStationery() {
  const large = [
    ...palette.map((color) => paper(color)),
    paper(palette[0], true),
    paper(palette[3], true),
  ];
  const medium = large.map(halfSize);
  const small = medium.map(halfSize);
  const tiny = small.map(halfSize);
  const levels = [tiny, small, medium, large].map((level) => level.map(freeze));
  return {
    get(color: number, width: number) {
      const level = width < 30 ? 0 : width < 65 ? 1 : width < 130 ? 2 : 3;
      return levels[level][color];
    },
    dispose() {
      for (const images of levels) {
        for (const image of images) {
          if ('close' in image) image.close();
        }
      }
    },
  };
}
