import { useRef, useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  WALLPAPER_FONTS,
  WALLPAPER_IMAGE_ACCEPT,
  WALLPAPER_POSITIONS,
  WALLPAPER_SIZES,
  wallpaperPositionLabel,
  type WallpaperDevice,
  type WallpaperFont,
  type WallpaperPosition,
} from "@/lib/wallpaper";
import { readWallpaperImage, WallpaperImageError } from "@/lib/wallpaper-canvas";
import { WallpaperCard } from "./WallpaperCard";

export type WallpaperBackgroundState = {
  type: "color" | "image";
  /** A --wallpaper-* token, or null when the custom color is in use. */
  preset: string | null;
  customColor: string;
  image: { canvas: HTMLCanvasElement; name: string } | null;
};

const COLORS = [
  { name: "White", token: "--wallpaper-white" },
  { name: "Coral", token: "--wallpaper-coral" },
  { name: "Teal", token: "--wallpaper-teal" },
  { name: "Orange", token: "--wallpaper-orange" },
  { name: "Lime", token: "--wallpaper-lime" },
  { name: "Violet", token: "--wallpaper-violet" },
];

const BACKGROUND_TYPES = [
  { value: "color", label: "Color" },
  { value: "image", label: "Image" },
] as const;

const touchHeight = "h-11 sm:h-10";
const swatch = "relative h-10 w-10 shrink-0 cursor-pointer rounded-full border border-input";
const swatchSelected = "ring-2 ring-primary ring-offset-2 ring-offset-card";

function Picker({
  labelledBy,
  value,
  onChange,
  options,
}: {
  labelledBy: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-labelledby={labelledBy} className="text-base md:text-sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function BackgroundSettings({
  value,
  onChange,
}: {
  value: WallpaperBackgroundState;
  onChange: (change: Partial<WallpaperBackgroundState>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // so the same file can be chosen again
    if (!file) return;
    setReading(true);
    try {
      onChange({ image: { canvas: await readWallpaperImage(file), name: file.name } });
    } catch (error) {
      toast.error(
        error instanceof WallpaperImageError
          ? error.message
          : "That image couldn't be read. Try another image.",
      );
    } finally {
      setReading(false);
    }
  };

  return (
    <WallpaperCard id="wallpaper-background" title="Background">
      <div role="group" aria-label="Background type" className="flex gap-2">
        {BACKGROUND_TYPES.map((type) => (
          <Button
            key={type.value}
            variant={value.type === type.value ? "default" : "secondary"}
            aria-pressed={value.type === type.value}
            className={touchHeight}
            onClick={() => onChange({ type: type.value })}
          >
            {type.label}
          </Button>
        ))}
      </div>
      {value.type === "color" ? (
        <>
          <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-muted-foreground">
            <span
              className={cn(
                swatch,
                "focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-ring",
                value.preset === null && swatchSelected,
              )}
              style={{ backgroundColor: value.customColor }}
            >
              <input
                type="color"
                value={value.customColor}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                // Picking the color it already shows fires no change, so opening it selects it too.
                onClick={() => onChange({ preset: null })}
                onChange={(event) => onChange({ preset: null, customColor: event.target.value })}
              />
            </span>
            Custom color
          </label>
          <div role="group" aria-label="Preset colors" className="flex flex-wrap gap-2 sm:gap-3">
            {COLORS.map((color) => (
              <button
                key={color.token}
                type="button"
                aria-label={`${color.name} background`}
                aria-pressed={value.preset === color.token}
                onClick={() => onChange({ preset: color.token })}
                className={cn(
                  swatch,
                  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
                  value.preset === color.token ? swatchSelected : "hover:ring-2 hover:ring-input",
                )}
                style={{ backgroundColor: `var(${color.token})` }}
              />
            ))}
          </div>
        </>
      ) : (
        <>
          <Button
            variant="secondary"
            className={cn("w-full", touchHeight)}
            disabled={reading}
            onClick={() => fileRef.current?.click()}
          >
            <Upload />
            {reading ? "Reading image…" : "Upload image"}
          </Button>
          <input
            ref={fileRef}
            aria-label="Background image"
            type="file"
            accept={WALLPAPER_IMAGE_ACCEPT}
            className="hidden"
            onChange={(event) => void chooseImage(event)}
          />
          {value.image && (
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {value.image.name}
              </p>
              <Button
                variant="ghost"
                className={cn("px-4", touchHeight)}
                onClick={() => onChange({ image: null, type: "color" })}
              >
                Remove image
              </Button>
            </div>
          )}
        </>
      )}
    </WallpaperCard>
  );
}

export function DeviceSettings({
  value,
  onChange,
}: {
  value: WallpaperDevice;
  onChange: (device: WallpaperDevice) => void;
}) {
  return (
    <WallpaperCard id="wallpaper-device" title="Device">
      <Picker
        labelledBy="wallpaper-device-heading"
        value={value}
        onChange={(id) => {
          const size = WALLPAPER_SIZES.find((item) => item.id === id);
          if (size) onChange(size.id);
        }}
        options={WALLPAPER_SIZES.map((item) => ({ value: item.id, label: item.label }))}
      />
    </WallpaperCard>
  );
}

export function FontSettings({
  font,
  onFontChange,
  fontSize,
  onFontSizeChange,
  bold,
  onBoldChange,
}: {
  font: WallpaperFont;
  onFontChange: (font: WallpaperFont) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  bold: boolean;
  onBoldChange: (bold: boolean) => void;
}) {
  return (
    <WallpaperCard id="wallpaper-font" title="Font">
      <Picker
        labelledBy="wallpaper-font-heading"
        value={font.name}
        onChange={(name) => {
          const next = WALLPAPER_FONTS.find((item) => item.name === name);
          if (next) onFontChange(next);
        }}
        options={WALLPAPER_FONTS.map(({ name }) => ({ value: name, label: name }))}
      />
      <div>
        <div className="flex justify-between text-sm font-medium">
          <label htmlFor="wallpaper-font-size">Font size</label>
          <span aria-hidden="true" className="text-muted-foreground">
            {fontSize} px
          </span>
        </div>
        <input
          id="wallpaper-font-size"
          type="range"
          min="20"
          max="100"
          value={fontSize}
          aria-valuetext={`${fontSize} px`}
          className="block h-11 w-full cursor-pointer accent-primary sm:h-8"
          onChange={(event) => onFontSizeChange(Number(event.target.value))}
        />
      </div>
      <label className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium sm:min-h-0">
        Bold text
        <Switch checked={bold} onCheckedChange={onBoldChange} />
      </label>
    </WallpaperCard>
  );
}

export function PositionSettings({
  device,
  value,
  onChange,
}: {
  device: (typeof WALLPAPER_SIZES)[number];
  value: WallpaperPosition;
  onChange: (position: WallpaperPosition) => void;
}) {
  return (
    <WallpaperCard id="wallpaper-position" title="Position">
      <Picker
        labelledBy="wallpaper-position-heading"
        value={value}
        onChange={(name) => {
          const next = WALLPAPER_POSITIONS.find((item) => item === name);
          if (next) onChange(next);
        }}
        options={WALLPAPER_POSITIONS.map((item) => ({
          value: item,
          label: wallpaperPositionLabel(item),
        }))}
      />
      <div
        role="group"
        aria-label={`${device.label} position grid`}
        className={cn(
          "mx-auto grid grid-cols-3 grid-rows-3 gap-px overflow-hidden rounded-xl border border-border bg-border",
          device.id === "mobile" ? "w-36" : "w-60",
        )}
        style={{ aspectRatio: `${device.width} / ${device.height}` }}
      >
        {WALLPAPER_POSITIONS.map((item) => {
          const label = wallpaperPositionLabel(item);
          return (
            <button
              key={item}
              type="button"
              aria-label={`Place text ${label}`}
              aria-pressed={value === item}
              title={label}
              onClick={() => onChange(item)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                value === item
                  ? "bg-tonal text-primary"
                  : "bg-card text-muted-foreground hover:bg-accent",
              )}
            >
              <span aria-hidden="true" className="flex w-5 flex-col gap-1">
                <span className="h-0.5 w-full rounded-full bg-current" />
                <span className="h-0.5 w-full rounded-full bg-current" />
                <span className="h-0.5 w-3 rounded-full bg-current" />
              </span>
            </button>
          );
        })}
      </div>
    </WallpaperCard>
  );
}
