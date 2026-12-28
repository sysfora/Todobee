import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
  moveWallpaperTask,
  wallpaperDropIndex,
  wallpaperRowOffset,
  type WallpaperTask,
} from "@/lib/wallpaper";

const ROW_GAP = 8; // space-y-2 between rows
const DRAG_THRESHOLD = 6;
const SCROLL_EDGE = 64;
const HEADER_HEIGHT = 64; // the sticky site header covers the top of the page

type Session = {
  id: string;
  startY: number;
  y: number;
  scrollY: number;
  center: number;
  midpoints: number[];
  step: number;
  from: number;
  index: number;
  active: boolean;
  frame: number;
};

const rowsIn = (list: HTMLElement | null) =>
  Array.from(list?.querySelectorAll<HTMLElement>("[data-wallpaper-task]") ?? []);

const middleOf = (row: HTMLElement) => {
  const box = row.getBoundingClientRect();
  return box.top + box.height / 2 + window.scrollY;
};

function scrollSpeed(y: number): number {
  const top = HEADER_HEIGHT + SCROLL_EDGE;
  const bottom = window.innerHeight - SCROLL_EDGE;
  if (y < top) return -Math.min(12, (top - y) / 4);
  if (y > bottom) return Math.min(12, (y - bottom) / 4);
  return 0;
}

/** Reorders tasks by dragging a row's handle, or with the arrow keys while it is focused. */
export function useTaskReorder({
  listRef,
  tasks,
  onChange,
  onMoved,
}: {
  listRef: RefObject<HTMLElement | null>;
  tasks: WallpaperTask[];
  onChange: (tasks: WallpaperTask[]) => void;
  onMoved: (task: WallpaperTask, position: number) => void;
}) {
  const session = useRef<Session | null>(null);
  const [dragging, setDragging] = useState<
    (Pick<Session, "id" | "index" | "from" | "step"> & { delta: number }) | null
  >(null);

  const move = (from: number, to: number) => {
    const task = tasks[from];
    const target = tasks[to];
    if (!task || !target || task === target) return;
    onChange(moveWallpaperTask(tasks, task.id, target.id));
    onMoved(task, to + 1);
  };

  const update = () => {
    const current = session.current;
    if (!current?.active) return;
    const delta = current.y - current.startY + window.scrollY - current.scrollY;
    current.index = wallpaperDropIndex(current.center + delta, current.midpoints);
    const { id, index, from, step } = current;
    setDragging({ id, index, from, step, delta });
  };

  const finish = (drop: boolean) => {
    const current = session.current;
    if (!current) return;
    cancelAnimationFrame(current.frame);
    session.current = null;
    if (!current.active) return;
    const rows = rowsIn(listRef.current);
    const tops = new Map(rows.map((row) => [row, row.getBoundingClientRect().top]));
    // Commit the new order and remove the drag offsets together, so rows glide from where
    // they are instead of animating the old offsets against the new order.
    flushSync(() => {
      if (drop) move(current.from, current.index);
      setDragging(null);
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const row of rows) {
      const top = row.getBoundingClientRect().top;
      const offset = (tops.get(row) ?? top) - top;
      if (Math.abs(offset) <= 0.5) continue;
      row.animate([{ transform: `translateY(${offset}px)` }, { transform: "translateY(0px)" }], {
        duration: 150,
        easing: "ease-out",
      });
    }
  };

  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = finish;
  });

  // The handle gives up focus while dragging, so Escape is listened for on the page.
  const isDragging = dragging !== null;
  useEffect(() => {
    if (!isDragging) return undefined;
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") latestFinish.current(false);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [isDragging]);

  useEffect(
    () => () => {
      if (session.current) cancelAnimationFrame(session.current.frame);
      session.current = null;
    },
    [],
  );

  const handleProps = (task: WallpaperTask, index: number) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || !event.isPrimary || session.current) return;
      const rows = rowsIn(listRef.current);
      const row = rows[index];
      if (!row) return;
      rows.forEach((item) => item.getAnimations().forEach((animation) => animation.finish()));
      session.current = {
        id: task.id,
        startY: event.clientY,
        y: event.clientY,
        scrollY: window.scrollY,
        center: middleOf(row),
        midpoints: rows.filter((item) => item !== row).map(middleOf),
        step: row.getBoundingClientRect().height + ROW_GAP,
        from: index,
        index,
        active: false,
        frame: 0,
      };
      // Pointer dragging must not leave a focus ring behind after the drop.
      event.currentTarget.blur();
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      const current = session.current;
      if (!current) return;
      current.y = event.clientY;
      if (!current.active) {
        if (Math.abs(current.y - current.startY) < DRAG_THRESHOLD) return;
        current.active = true;
        const scroll = () => {
          if (session.current !== current) return;
          const speed = scrollSpeed(current.y);
          if (speed) {
            window.scrollBy(0, speed);
            update();
          }
          current.frame = requestAnimationFrame(scroll);
        };
        current.frame = requestAnimationFrame(scroll);
      }
      event.preventDefault();
      update();
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onLostPointerCapture: () => finish(false),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || session.current) return;
      event.preventDefault();
      const handle = event.currentTarget;
      flushSync(() => move(index, index + (event.key === "ArrowUp" ? -1 : 1)));
      // Moving a row in the page can drop focus; keep it so the key can be pressed again.
      handle.focus();
    },
  });

  const rowStyle = (task: WallpaperTask, index: number): CSSProperties => {
    if (!dragging) return {};
    const offset =
      dragging.id === task.id
        ? dragging.delta
        : wallpaperRowOffset(index, dragging.from, dragging.index, dragging.step);
    return { transform: `translateY(${offset}px)` };
  };

  return { draggingId: dragging?.id ?? null, handleProps, rowStyle };
}
