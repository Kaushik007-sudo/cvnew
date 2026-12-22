import {
  CanvasTexture,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is not available");
  return { canvas, context };
}

function toTexture(canvas: HTMLCanvasElement, repeat = true): Texture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (repeat) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
  }
  texture.anisotropy = 8;
  return texture;
}

export function hexColor(value: number) {
  return `#${value.toString(16).padStart(6, "0")}`;
}

/** Asphalt with edge and lane lines. One tile covers 24 m of road. */
export function createRoadTexture(tint: "dark" | "warm" | "cold") {
  const { canvas, context } = makeCanvas(1024, 1024);
  const base = { dark: "#34363d", warm: "#55504c", cold: "#5a616a" }[tint];
  context.fillStyle = base;
  context.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 26000; i += 1) {
    const light = Math.random() > 0.5;
    context.fillStyle = light
      ? `rgba(255,255,255,${Math.random() * 0.07})`
      : `rgba(0,0,0,${Math.random() * 0.16})`;
    const size = 1 + Math.random() * 2.4;
    context.fillRect(Math.random() * 1024, Math.random() * 1024, size, size);
  }
  // Darker tyre tracks down each lane.
  for (const centre of [0.18, 0.32, 0.43, 0.57, 0.68, 0.82]) {
    const x = centre * 1024;
    const gradient = context.createLinearGradient(x - 48, 0, x + 48, 0);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(0.5, "rgba(0,0,0,0.2)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(x - 48, 0, 96, 1024);
  }
  context.fillStyle = "rgba(245,245,240,0.92)";
  context.fillRect(26, 0, 12, 1024);
  context.fillRect(986, 0, 12, 1024);
  for (const x of [341, 683]) {
    context.fillRect(x - 5, 60, 10, 300);
    context.fillRect(x - 5, 572, 10, 300);
  }
  return toTexture(canvas);
}

export function createKerbTexture(color: number) {
  const { canvas, context } = makeCanvas(32, 128);
  context.fillStyle = "#f1f1ee";
  context.fillRect(0, 0, 32, 128);
  context.fillStyle = hexColor(color);
  context.fillRect(0, 0, 32, 64);
  return toTexture(canvas);
}

/** Concrete barrier panel with a coloured stripe. */
export function createBarrierTexture(base: number, accent: number) {
  const { canvas, context } = makeCanvas(256, 128);
  context.fillStyle = hexColor(base);
  context.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 900; i += 1) {
    context.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
    context.fillRect(Math.random() * 256, Math.random() * 128, 5, 2);
  }
  context.fillStyle = hexColor(accent);
  context.fillRect(0, 30, 128, 24);
  context.fillStyle = "rgba(255,255,255,0.85)";
  context.fillRect(128, 30, 128, 24);
  context.fillStyle = "rgba(0,0,0,0.45)";
  context.fillRect(0, 0, 3, 128);
  context.fillRect(0, 112, 256, 16);
  return toTexture(canvas);
}

/** Building wall and matching window-light map. One tile is 8 x 8 windows. */
export function createFacadeTextures(palette: string[], litShare: number) {
  const wall = makeCanvas(512, 512);
  const glow = makeCanvas(512, 512);
  wall.context.fillStyle = "#8b8f9c";
  wall.context.fillRect(0, 0, 512, 512);
  glow.context.fillStyle = "#000";
  glow.context.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      const x = column * 64 + 9;
      const y = row * 64 + 12;
      wall.context.fillStyle = "#1c2230";
      wall.context.fillRect(x, y, 46, 38);
      if (Math.random() > litShare) continue;
      glow.context.globalAlpha = 0.35 + Math.random() * 0.65;
      glow.context.fillStyle =
        palette[Math.floor(Math.random() * palette.length)];
      glow.context.fillRect(x, y, 46, 38);
      glow.context.fillStyle = "rgba(0,0,0,0.45)";
      if (Math.random() > 0.5) glow.context.fillRect(x + 22, y, 3, 38);
      if (Math.random() > 0.6) glow.context.fillRect(x, y, 46, 12);
      glow.context.globalAlpha = 1;
    }
  }
  return { wall: toTexture(wall.canvas), glow: toTexture(glow.canvas) };
}

export function createSignTexture(
  lines: [string, string],
  color: number,
  dark = true,
) {
  const { canvas, context } = makeCanvas(1024, 384);
  const accent = hexColor(color);
  context.fillStyle = dark ? "#070910" : "#f7f7f5";
  context.fillRect(0, 0, 1024, 384);
  context.strokeStyle = accent;
  context.lineWidth = 14;
  context.strokeRect(16, 16, 992, 352);
  context.fillStyle = accent;
  context.beginPath();
  context.moveTo(16, 368);
  context.lineTo(190, 368);
  context.lineTo(80, 16);
  context.lineTo(16, 16);
  context.fill();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = dark ? "#ffffff" : "#101218";
  context.font = "italic 900 118px Arial, sans-serif";
  context.fillText(lines[0], 580, 158, 740);
  context.fillStyle = accent;
  context.font = "700 54px Arial, sans-serif";
  context.fillText(lines[1], 580, 278, 740);
  return toTexture(canvas, false);
}

export function createChevronTexture(color: number) {
  const { canvas, context } = makeCanvas(256, 128);
  context.fillStyle = "#101218";
  context.fillRect(0, 0, 256, 128);
  context.fillStyle = hexColor(color);
  for (const x of [22, 100, 178]) {
    context.beginPath();
    context.moveTo(x, 14);
    context.lineTo(x + 26, 14);
    context.lineTo(x + 62, 64);
    context.lineTo(x + 26, 114);
    context.lineTo(x, 114);
    context.lineTo(x + 36, 64);
    context.fill();
  }
  return toTexture(canvas, false);
}

export function createCheckerTexture() {
  const { canvas, context } = makeCanvas(256, 32);
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 16; column += 1) {
      context.fillStyle = (row + column) % 2 ? "#0c0d10" : "#f6f6f2";
      context.fillRect(column * 16, row * 16, 16, 16);
    }
  }
  return toTexture(canvas, false);
}

/** Soft round glow for lamps, headlights, smoke, and light pools. */
export function createGlowTexture() {
  const { canvas, context } = makeCanvas(128, 128);
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.6, "rgba(255,255,255,0.13)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = toTexture(canvas, false);
  texture.minFilter = LinearFilter;
  return texture;
}

/** Blurred car-sized patch, dark right up to the edge of the body. */
export function createContactTexture() {
  const { canvas, context } = makeCanvas(128, 256);
  // Draw the shape off-canvas so that only its blur lands on the texture.
  context.shadowColor = "#000";
  context.shadowBlur = 26;
  context.shadowOffsetX = 400;
  context.fillRect(30 - 400, 34, 68, 188);
  context.fillRect(30 - 400, 34, 68, 188);
  return toTexture(canvas, false);
}
