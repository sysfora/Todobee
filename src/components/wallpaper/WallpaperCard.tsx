import type { ReactNode } from "react";

/** One step of the Wallpaper page. The heading's id is `<id>-heading`, for labelling controls. */
export function WallpaperCard({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <h2 id={`${id}-heading`} className="text-base font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}
