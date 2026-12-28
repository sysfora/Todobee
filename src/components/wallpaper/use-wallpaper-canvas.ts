import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { drawWallpaper, loadWallpaperFont, type WallpaperDesign } from "@/lib/wallpaper-canvas";

/** Creating the full-size file is slow on phones, so it waits until changes settle. */
const EXPORT_DELAY_MS = 200;

/** Keeps the preview canvas and the ready-to-save PNG in step with the design (pass it memoized). */
export function useWallpaperCanvas(design: WallpaperDesign) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [png, setPng] = useState<Blob | null>(null);
  const [fits, setFits] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    setPng(null);
    const render = async () => {
      await loadWallpaperFont(design);
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      setFits(drawWallpaper(canvas, design));
      timer = window.setTimeout(() => {
        canvas.toBlob((blob) => {
          if (cancelled) return;
          if (blob) setPng(blob);
          else toast.error("Your wallpaper couldn't be created. Try a smaller image.");
        }, "image/png");
      }, EXPORT_DELAY_MS);
    };
    render().catch(() => {
      if (!cancelled) toast.error("Your wallpaper couldn't be created. Please try again.");
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [design]);

  return { canvasRef, png, fits };
}
