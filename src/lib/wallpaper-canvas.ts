import {
  fitWallpaperText,
  wallpaperImageProblem,
  wallpaperOrigin,
  wallpaperTaskText,
  type WallpaperFont,
  type WallpaperListStyle,
  type WallpaperPosition,
  type WallpaperTask,
} from "./wallpaper";

export type WallpaperDesign = {
  width: number;
  height: number;
  /** A CSS color, or the name of a --wallpaper-* token. */
  color: string;
  image: HTMLCanvasElement | null;
  font: WallpaperFont;
  fontSize: number;
  bold: boolean;
  position: WallpaperPosition;
  listStyle: WallpaperListStyle;
  tasks: WallpaperTask[];
};

/** Shown to the person as is, unlike unexpected browser errors. */
export class WallpaperImageError extends Error {}

// Phones refuse canvases above roughly 16 million pixels, and decoding extreme photos crashes them.
const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_PHOTO_PIXELS = 120_000_000;
const LONGEST_SIDE = 2560;

const fontCss = (font: WallpaperFont, size: number, bold: boolean) =>
  [
    `${bold ? "bold" : "normal"} ${size}px "${font.name}"`,
    ...(font.webFont ? [`"${font.webFont}"`] : []),
    font.generic,
  ].join(", ");

const stylesheets = new Map<string, Promise<void>>();

function loadStylesheet(family: string): Promise<void> {
  const pending = stylesheets.get(family);
  if (pending) return pending;
  const loading = new Promise<void>((resolve) => {
    const weights = family === "Anton" ? "" : ":wght@400;700";
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${family.replaceAll(" ", "+")}${weights}&display=swap`;
    link.onload = () => resolve();
    link.onerror = () => {
      // Draw with the device's own font now, and try again on the next change.
      stylesheets.delete(family);
      link.remove();
      resolve();
    };
    document.head.appendChild(link);
  });
  stylesheets.set(family, loading);
  return loading;
}

/** A canvas never waits for fonts itself, so the exact weight and letters load before drawing. */
export async function loadWallpaperFont({ font, bold, tasks }: WallpaperDesign): Promise<void> {
  if (!tasks.length) return;
  if (font.webFont) await loadStylesheet(font.webFont);
  const letters = tasks.map((task) => task.text).join("");
  // A font that can't be downloaded still draws with the fallback.
  await document.fonts.load(fontCss(font, 50, bold), letters).catch(() => []);
}

/** Average brightness from 0 (black) to 255 (white). */
function brightness(canvas: HTMLCanvasElement): number {
  const sample = document.createElement("canvas");
  sample.width = 16;
  sample.height = 16;
  const ctx = sample.getContext("2d");
  if (!ctx) return 0;
  ctx.drawImage(canvas, 0, 0, 16, 16);
  const { data } = ctx.getImageData(0, 0, 16, 16);
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    total += (data[i] ?? 0) * 0.299 + (data[i + 1] ?? 0) * 0.587 + (data[i + 2] ?? 0) * 0.114;
  }
  return total / (data.length / 4);
}

/** Draws the wallpaper at full size. Returns whether every task fits. */
export function drawWallpaper(canvas: HTMLCanvasElement, design: WallpaperDesign): boolean {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  const { width, height, image, font, bold } = design;
  canvas.width = width;
  canvas.height = height;

  const styles = getComputedStyle(canvas);
  const resolve = (color: string) =>
    color.startsWith("--") ? styles.getPropertyValue(color).trim() : color;
  ctx.fillStyle = resolve(design.color);
  ctx.fillRect(0, 0, width, height);
  if (image) {
    const scale = Math.max(width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }

  const light = brightness(canvas) > 128;
  const [textColor, shadowColor] = light
    ? ["--wallpaper-black", "--wallpaper-white"]
    : ["--wallpaper-white", "--wallpaper-black"];
  const text = fitWallpaperText(
    design.tasks.map((task, index) => wallpaperTaskText(task.text, index, design.listStyle)),
    design,
    (size) => {
      ctx.font = fontCss(font, size, bold);
      return (value) => ctx.measureText(value).width;
    },
  );
  const origin = wallpaperOrigin(width, height, text.size, text.lines.length, design.position);
  ctx.font = fontCss(font, text.size, bold);
  ctx.fillStyle = resolve(textColor);
  if (image) {
    ctx.shadowColor = resolve(shadowColor);
    ctx.shadowBlur = text.size / 5;
  }
  ctx.textAlign = origin.align;
  ctx.textBaseline = "middle";
  text.lines.forEach((line, index) =>
    ctx.fillText(line, origin.x, origin.y + index * text.size * 1.5),
  );
  return text.fits;
}

/** Reads a photo on the device and shrinks it to wallpaper size; nothing is uploaded. */
export async function readWallpaperImage(file: File): Promise<HTMLCanvasElement> {
  const problem = wallpaperImageProblem(file);
  if (problem) throw new WallpaperImageError(problem);
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    await new Promise<void>((resolve, reject) => {
      photo.onload = () => resolve();
      photo.onerror = () =>
        reject(new WallpaperImageError("That image couldn't be read. Try another image."));
      photo.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = photo;
    if (!width || !height || width * height > MAX_PHOTO_PIXELS) {
      throw new WallpaperImageError("That image's dimensions are too large. Try a smaller one.");
    }
    const scale = Math.min(
      1,
      Math.max(LONGEST_SIDE / width, LONGEST_SIDE / height),
      Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(width * scale));
    canvas.height = Math.max(1, Math.floor(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable");
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Phones get the share sheet (where "Save Image" lives); computers get a normal download. */
export async function saveWallpaper(png: Blob, filename: string): Promise<void> {
  const file = new File([png], filename, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Todobee wallpaper" });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
