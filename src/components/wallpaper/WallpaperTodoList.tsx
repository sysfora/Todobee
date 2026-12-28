import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import {
  AlignLeft,
  ArrowDownAZ,
  GripVertical,
  List,
  ListOrdered,
  Minus,
  Plus,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { iconAction } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  sortWallpaperTasks,
  wallpaperTaskText,
  type WallpaperListStyle,
  type WallpaperTask,
} from "@/lib/wallpaper";
import { useTaskReorder } from "./use-task-reorder";
import { WallpaperCard } from "./WallpaperCard";

const LIST_STYLES: { value: WallpaperListStyle; label: string; icon: LucideIcon }[] = [
  { value: "none", label: "No markers", icon: AlignLeft },
  { value: "bullets", label: "Bullets", icon: List },
  { value: "numbers", label: "Numbered", icon: ListOrdered },
  { value: "dash", label: "Dash", icon: Minus },
];

const rowAction = cn(iconAction, "pointer-coarse:h-11 pointer-coarse:w-11");

export function WallpaperTodoList({
  tasks,
  onTasksChange,
  listStyle,
  onListStyleChange,
}: {
  tasks: WallpaperTask[];
  onTasksChange: (tasks: WallpaperTask[]) => void;
  listStyle: WallpaperListStyle;
  onListStyleChange: (style: WallpaperListStyle) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const styleGroupRef = useRef<HTMLDivElement>(null);
  const [newTask, setNewTask] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const { draggingId, handleProps, rowStyle } = useTaskReorder({
    listRef,
    tasks,
    onChange: onTasksChange,
    onMoved: (task, position) => setAnnouncement(`${task.text} moved to position ${position}.`),
  });

  const addTask = (event: FormEvent) => {
    event.preventDefault();
    const text = newTask.trim();
    if (!text) return;
    onTasksChange([...tasks, { id: crypto.randomUUID(), text, createdAt: Date.now() }]);
    setNewTask("");
  };

  const removeTask = (task: WallpaperTask, index: number) => {
    flushSync(() => {
      onTasksChange(tasks.filter((item) => item.id !== task.id));
      setAnnouncement(`${task.text} removed.`);
    });
    // Keep keyboard users in place; the text box is avoided because it opens the phone keyboard.
    const remaining = listRef.current?.querySelectorAll<HTMLElement>("[data-remove-task]");
    const next = remaining?.[Math.min(index, remaining.length - 1)];
    (next ?? styleGroupRef.current?.querySelector("button"))?.focus({ preventScroll: true });
  };

  return (
    <WallpaperCard id="wallpaper-todo-list" title="Your todo list">
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="sr-only">
          {announcement}
        </p>
        <div
          ref={styleGroupRef}
          role="group"
          aria-label="List style"
          className="flex min-w-0 flex-1 items-center gap-1 rounded-full border border-border p-1 sm:flex-none"
        >
          {LIST_STYLES.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant={listStyle === value ? "tonal" : "ghost"}
              aria-label={label}
              title={label}
              aria-pressed={listStyle === value}
              className="min-w-0 flex-1 px-0 sm:w-12 sm:flex-none"
              onClick={() => onListStyleChange(value)}
            >
              <Icon />
            </Button>
          ))}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-11 shrink-0 px-3 text-primary sm:h-10"
              disabled={tasks.length < 2}
            >
              <ArrowDownAZ />
              Sort
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onTasksChange(sortWallpaperTasks(tasks, "created"))}>
              Date created
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onTasksChange(sortWallpaperTasks(tasks, "title"))}>
              Alphabetically
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <form className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2" onSubmit={addTask}>
        <Input
          aria-label="New to-do"
          placeholder="Add a new to-do"
          value={newTask}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(event) => setNewTask(event.target.value)}
        />
        <Button type="submit" className="h-11 px-4" disabled={!newTask.trim()}>
          <Plus />
          Add
        </Button>
      </form>
      {tasks.length > 0 && (
        <>
          <p id="wallpaper-reorder-help" className="sr-only">
            Drag to move this task, or use the Up and Down arrow keys.
          </p>
          <ol ref={listRef} aria-label="Wallpaper tasks" className="space-y-2">
            {tasks.map((task, index) => {
              const isDragged = draggingId === task.id;
              return (
                <li
                  key={task.id}
                  data-wallpaper-task={task.id}
                  style={rowStyle(task, index)}
                  className={cn(
                    "relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1 rounded-xl border border-border bg-card p-1 sm:gap-x-2 sm:p-2",
                    draggingId && "select-none",
                    isDragged
                      ? "z-10 border-primary shadow-lg ring-2 ring-primary/15"
                      : draggingId &&
                          "transition-transform duration-150 motion-reduce:transition-none",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Move ${task.text}`}
                    aria-describedby="wallpaper-reorder-help"
                    className={cn(
                      rowAction,
                      "touch-none cursor-grab select-none active:cursor-grabbing",
                      isDragged && "bg-primary/10 text-primary",
                    )}
                    onContextMenu={(event) => event.preventDefault()}
                    {...handleProps(task, index)}
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>
                  <span className="min-w-0 text-sm leading-5 wrap-anywhere">
                    {wallpaperTaskText(task.text, index, listStyle)}
                  </span>
                  <button
                    type="button"
                    data-remove-task
                    aria-label={`Remove ${task.text}`}
                    className={cn(rowAction, "hover:text-danger")}
                    onClick={() => removeTask(task, index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </WallpaperCard>
  );
}
