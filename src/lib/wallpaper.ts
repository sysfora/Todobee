export const WALLPAPER_SIZES = [
  { id: "desktop", label: "Desktop", width: 2560, height: 1600 },
  { id: "mobile", label: "Mobile", width: 1179, height: 2556 },
] as const;
export type WallpaperDevice = (typeof WALLPAPER_SIZES)[number]["id"];

export const WALLPAPER_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "middle-center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type WallpaperPosition = (typeof WALLPAPER_POSITIONS)[number];

/** "top-left" -> "Top Left" */
export function wallpaperPositionLabel(position: WallpaperPosition): string {
  return position
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Phones rarely ship these desktop fonts, so each one names a similar web font to load
 * instead of silently falling back to the same system font for every choice.
 */
export const WALLPAPER_FONTS = [
  { name: "Google Sans", webFont: null, generic: "sans-serif" },
  { name: "Arial", webFont: "Arimo", generic: "sans-serif" },
  { name: "Comic Sans MS", webFont: "Comic Neue", generic: "cursive" },
  { name: "Courier New", webFont: "Cousine", generic: "monospace" },
  { name: "Garamond", webFont: "EB Garamond", generic: "serif" },
  { name: "Impact", webFont: "Anton", generic: "sans-serif" },
  { name: "Palatino", webFont: "Gelasio", generic: "serif" },
  { name: "Times New Roman", webFont: "Tinos", generic: "serif" },
  { name: "Verdana", webFont: "Noto Sans", generic: "sans-serif" },
] as const;
export type WallpaperFont = (typeof WALLPAPER_FONTS)[number];

export type WallpaperListStyle = "none" | "bullets" | "numbers" | "dash";
export const DEFAULT_WALLPAPER_LIST_STYLE: WallpaperListStyle = "none";

const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/bmp",
];
export const WALLPAPER_IMAGE_ACCEPT = IMAGE_TYPES.join(",");
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/** Photo formats only: SVG files can carry markup, and huge files crash phone browsers. */
export function wallpaperImageProblem(file: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES.includes(file.type))
    return "Choose a photo or image file, such as a JPG or PNG.";
  if (file.size > MAX_IMAGE_BYTES) return "That image is too large. Choose one under 30 MB.";
  return null;
}

export type WallpaperTask = { id: string; text: string; createdAt: number };

/** Insertion slot among the non-dragged rows; their positions stay stable during a drag. */
export function wallpaperDropIndex(y: number, midpoints: number[]): number {
  const index = midpoints.findIndex((midpoint) => y < midpoint);
  return index < 0 ? midpoints.length : index;
}

/** Shift neighbouring rows into the gap while the original row follows the pointer. */
export function wallpaperRowOffset(index: number, from: number, to: number, step: number): number {
  if (from < to && index > from && index <= to) return -step;
  if (from > to && index >= to && index < from) return step;
  return 0;
}

export function sortWallpaperTasks(
  tasks: WallpaperTask[],
  by: "title" | "created" = "title",
): WallpaperTask[] {
  return [...tasks].sort((a, b) =>
    by === "created"
      ? a.createdAt - b.createdAt
      : a.text.localeCompare(b.text, "en", { sensitivity: "base", numeric: true }),
  );
}

export function moveWallpaperTask(
  tasks: WallpaperTask[],
  fromId: string,
  toId: string,
): WallpaperTask[] {
  const from = tasks.findIndex((task) => task.id === fromId);
  const to = tasks.findIndex((task) => task.id === toId);
  if (from < 0 || to < 0 || from === to) return tasks;
  const result = [...tasks];
  const [task] = result.splice(from, 1);
  if (task) result.splice(to, 0, task);
  return result;
}

export function wallpaperTaskText(text: string, index: number, style: WallpaperListStyle): string {
  if (style === "numbers") return `${index + 1}. ${text}`;
  if (style === "bullets") return `• ${text}`;
  if (style === "dash") return `- ${text}`;
  return text;
}

/** Wrap even a single long word so wallpaper text stays within its margins. */
export function wrapWallpaperText(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const character of word) {
      if (line && measure(line + character) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const MIN_FONT_SIZE = 8;

/** Largest size up to the chosen one at which every line fits inside the wallpaper. */
export function fitWallpaperText(
  texts: string[],
  { width, height, fontSize }: { width: number; height: number; fontSize: number },
  measureAt: (size: number) => (text: string) => number,
) {
  const layout = (size: number) => {
    const measure = measureAt(size);
    const lines = texts.flatMap((text) => wrapWallpaperText(text, width - size * 4, measure));
    return { size, lines, fits: lines.length * size * 1.5 + size * 4 <= height };
  };
  const chosen = layout(fontSize);
  if (chosen.fits) return chosen;
  let best = layout(MIN_FONT_SIZE);
  let low = MIN_FONT_SIZE + 1;
  let high = fontSize - 1;
  while (best.fits && low <= high) {
    const candidate = layout(Math.floor((low + high) / 2));
    if (candidate.fits) {
      best = candidate;
      low = candidate.size + 1;
    } else high = candidate.size - 1;
  }
  return best;
}

export function wallpaperOrigin(
  width: number,
  height: number,
  fontSize: number,
  lines: number,
  position: WallpaperPosition,
) {
  const margin = fontSize * 2;
  const blockHeight = Math.max(0, lines - 1) * fontSize * 1.5;
  const align = position.endsWith("left")
    ? "left"
    : position.endsWith("right")
      ? "right"
      : "center";
  return {
    x: align === "left" ? margin : align === "right" ? width - margin : width / 2,
    y: position.startsWith("top")
      ? margin
      : position.startsWith("bottom")
        ? height - margin - blockHeight
        : (height - blockHeight) / 2,
    align,
  } as const;
}
