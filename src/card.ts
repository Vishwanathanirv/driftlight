/**
 * The place you are flying over as a picture for a phone: a tall 1080 by 1920 card with the frame of the
 * world behind it, the world's own line, and how far the journey has come. The layout helpers are plain
 * functions so they can be tested; drawCard only paints what they work out.
 */

export const CARD_W = 1080;
export const CARD_H = 1920;

/** The part of a wide frame that fills a tall card: full height, centred sideways. Nothing is stretched. */
export function coverRect(sw: number, sh: number, dw: number, dh: number): { sx: number; sy: number; sw: number; sh: number } {
  const want = dw / dh;
  const have = sw / sh;
  if (have > want) {
    const w = sh * want;
    return { sx: (sw - w) / 2, sy: 0, sw: w, sh };
  }
  const h = sw / want;
  return { sx: 0, sy: (sh - h) / 2, sw, sh: h };
}

/** Breaks text into lines no wider than `maxW`, using the caller's own measuring function. A word wider than a line gets its own line. */
export function wrap(measure: (s: string) => number, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxW) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export interface CardSpec {
  /** The frame as drawn by the game. */
  frame: CanvasImageSource & { width: number; height: number };
  world: string;
  line: string;
  stats: string[];
  url: string;
  /** The world's own accent colour, as a CSS colour. */
  accent: string;
}

export function drawCard(ctx: CanvasRenderingContext2D, s: CardSpec): void {
  const W = CARD_W;
  const H = CARD_H;
  const serif = "ui-serif, Georgia, 'Times New Roman', serif";
  const r = coverRect(s.frame.width, s.frame.height, W, H);
  ctx.drawImage(s.frame, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);

  // A dark foot and a soft head, so the type reads over any world, bright ones included.
  const foot = ctx.createLinearGradient(0, H * 0.5, 0, H);
  foot.addColorStop(0, "rgba(6,8,14,0)");
  foot.addColorStop(1, "rgba(6,8,14,0.86)");
  ctx.fillStyle = foot;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);
  const head = ctx.createLinearGradient(0, 0, 0, H * 0.16);
  head.addColorStop(0, "rgba(6,8,14,0.55)");
  head.addColorStop(1, "rgba(6,8,14,0)");
  ctx.fillStyle = head;
  ctx.fillRect(0, 0, W, H * 0.16);

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,244,228,0.9)";
  ctx.font = `500 34px ${serif}`;
  ctx.letterSpacing = "14px";
  ctx.fillText("DRIFTLIGHT", W / 2, 130);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = s.accent;
  ctx.font = `500 36px ${serif}`;
  ctx.letterSpacing = "10px";
  ctx.fillText(s.world.toUpperCase(), W / 2, H - 470);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = "rgba(255,246,232,0.97)";
  ctx.font = `400 62px ${serif}`;
  const lines = wrap((t) => ctx.measureText(t).width, s.line, W - 200);
  const lh = 84;
  let y = H - 380;
  for (const l of lines) {
    ctx.fillText(l, W / 2, y);
    y += lh;
  }

  ctx.fillStyle = "rgba(255,236,208,0.72)";
  ctx.font = `400 34px ${serif}`;
  ctx.fillText(s.stats.join("   ·   "), W / 2, H - 150);
  ctx.font = `400 30px ${serif}`;
  ctx.fillText(s.url, W / 2, H - 88);
  ctx.textAlign = "start";
}
