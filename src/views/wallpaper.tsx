"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { LandingFooter, LandingNav } from "@/components/landing/LandingChrome";
import { Button } from "@/components/ui/button";
import { useWallpaperCanvas } from "@/components/wallpaper/use-wallpaper-canvas";
import { WallpaperCard } from "@/components/wallpaper/WallpaperCard";
import {
  BackgroundSettings,
  DeviceSettings,
  FontSettings,
  PositionSettings,
  type WallpaperBackgroundState,
} from "@/components/wallpaper/WallpaperSettings";
import { WallpaperTodoList } from "@/components/wallpaper/WallpaperTodoList";
import { applyTheme } from "@/lib/theme";
import {
  DEFAULT_WALLPAPER_LIST_STYLE,
  WALLPAPER_FONTS,
  WALLPAPER_SIZES,
  type WallpaperDevice,
  type WallpaperFont,
  type WallpaperListStyle,
  type WallpaperPosition,
  type WallpaperTask,
} from "@/lib/wallpaper";
import { saveWallpaper } from "@/lib/wallpaper-canvas";

export function WallpaperPage() {
  const [background, setBackground] = useState<WallpaperBackgroundState>({
    type: "color",
    preset: null,
    customColor: "#000000",
    image: null,
  });
  const [deviceId, setDeviceId] = useState<WallpaperDevice>("desktop");
  const [font, setFont] = useState<WallpaperFont>(WALLPAPER_FONTS[0]);
  const [fontSize, setFontSize] = useState(50);
  const [bold, setBold] = useState(false);
  const [position, setPosition] = useState<WallpaperPosition>("middle-center");
  const [listStyle, setListStyle] = useState<WallpaperListStyle>(DEFAULT_WALLPAPER_LIST_STYLE);
  const [tasks, setTasks] = useState<WallpaperTask[]>([]);

  const device = WALLPAPER_SIZES.find((item) => item.id === deviceId) ?? WALLPAPER_SIZES[0];
  const color = background.preset ?? background.customColor;
  const image = background.type === "image" ? (background.image?.canvas ?? null) : null;
  const design = useMemo(
    () => ({
      width: device.width,
      height: device.height,
      color,
      image,
      font,
      fontSize,
      bold,
      position,
      listStyle,
      tasks,
    }),
    [device, color, image, font, fontSize, bold, position, listStyle, tasks],
  );
  const { canvasRef, png, fits } = useWallpaperCanvas(design);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    // Someone on a phone most likely wants a phone wallpaper.
    if (matchMedia("(max-width: 767px)").matches) setDeviceId("mobile");
    return () => applyTheme();
  }, []);

  return (
    <div id="top" className="wallpaper-theme min-h-dvh bg-surface text-foreground">
      <LandingNav />
      <main>
        <section className="px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-20 sm:pb-14">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">Wallpaper</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">
            Create todo list wallpapers
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Increase your productivity with a free todo list wallpaper generator.
          </p>
        </section>
        <section className="mx-auto max-w-xl space-y-5 px-4 pb-16 sm:px-6 sm:pb-24">
          <BackgroundSettings
            value={background}
            onChange={(change) => setBackground((current) => ({ ...current, ...change }))}
          />
          <DeviceSettings value={deviceId} onChange={setDeviceId} />
          <FontSettings
            font={font}
            onFontChange={setFont}
            fontSize={fontSize}
            onFontSizeChange={setFontSize}
            bold={bold}
            onBoldChange={setBold}
          />
          <PositionSettings device={device} value={position} onChange={setPosition} />
          <WallpaperTodoList
            tasks={tasks}
            onTasksChange={setTasks}
            listStyle={listStyle}
            onListStyleChange={setListStyle}
          />
          <WallpaperCard id="wallpaper-preview" title="Preview">
            <canvas
              ref={canvasRef}
              width={device.width}
              height={device.height}
              role="img"
              aria-label="Wallpaper preview"
              className="mx-auto block max-h-[min(520px,80svh)] max-w-full rounded-xl border border-border"
            />
            {!fits && (
              <p role="status" className="text-center text-sm text-danger">
                Some to-dos don&apos;t fit. Remove or shorten a few.
              </p>
            )}
            <div className="flex justify-center">
              <Button
                className="h-11 w-full sm:h-10 sm:w-auto"
                disabled={!png}
                onClick={() => png && void saveWallpaper(png, `todobee-wallpaper-${deviceId}.png`)}
              >
                <Download />
                Download wallpaper
              </Button>
            </div>
          </WallpaperCard>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
