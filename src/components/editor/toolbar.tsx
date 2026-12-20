"use client";

import { type Editor, useEditorState } from "@tiptap/react";
import {
  Bold,
  ChevronDown,
  Code,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl";

const BLOCKS = [
  { id: "paragraph", label: "Normal text", className: "text-sm" },
  { id: "h1", label: "Heading 1", className: "text-xl font-semibold" },
  { id: "h2", label: "Heading 2", className: "text-lg font-semibold" },
  { id: "h3", label: "Heading 3", className: "text-base font-semibold" },
] as const;
type BlockId = (typeof BLOCKS)[number]["id"];

function ToolButton({
  icon: Icon,
  label,
  shortcut,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()} // keep editor selection
            onClick={onClick}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md text-foreground/80 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40",
              active && "bg-brand-soft text-brand hover:bg-brand-soft",
            )}
          />
        }
      >
        <Icon className="size-4" />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        {shortcut && <span className="ml-1.5 opacity-60">{shortcut}</span>}
      </TooltipContent>
    </Tooltip>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border" />;
}

export function Toolbar({ editor, disabled }: { editor: Editor; disabled?: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      blockquote: e.isActive("blockquote"),
      block: (e.isActive("heading", { level: 1 })
        ? "h1"
        : e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : "paragraph") as BlockId,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const setBlock = (id: BlockId) => {
    if (id === "paragraph") chain().setParagraph().run();
    else chain().setHeading({ level: Number(id.slice(1)) as 1 | 2 | 3 }).run();
  };
  const current = BLOCKS.find((b) => b.id === s.block)!;

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      aria-disabled={disabled}
      className={cn("flex items-center gap-0.5 overflow-x-auto px-1 py-1", disabled && "pointer-events-none opacity-50")}
    >
      <ToolButton icon={Undo2} label="Undo" shortcut={`${mod}+Z`} disabled={disabled || !s.canUndo} onClick={() => chain().undo().run()} />
      <ToolButton icon={Redo2} label="Redo" shortcut={`${mod}+Shift+Z`} disabled={disabled || !s.canRedo} onClick={() => chain().redo().run()} />
      <Divider />
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={disabled}
          aria-label={`Text style: ${current.label}`}
          className="inline-flex h-8 w-36 shrink-0 items-center justify-between gap-1 rounded-md px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted"
        >
          {current.label}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-48">
          {BLOCKS.map((b) => (
            <DropdownMenuItem key={b.id} onClick={() => setBlock(b.id)} className={cn("py-1.5", b.className, s.block === b.id && "bg-muted")}>
              {b.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Divider />
      <ToolButton icon={Bold} label="Bold" shortcut={`${mod}+B`} active={s.bold} disabled={disabled} onClick={() => chain().toggleBold().run()} />
      <ToolButton icon={Italic} label="Italic" shortcut={`${mod}+I`} active={s.italic} disabled={disabled} onClick={() => chain().toggleItalic().run()} />
      <ToolButton icon={Underline} label="Underline" shortcut={`${mod}+U`} active={s.underline} disabled={disabled} onClick={() => chain().toggleUnderline().run()} />
      <ToolButton icon={Strikethrough} label="Strikethrough" shortcut={`${mod}+Shift+S`} active={s.strike} disabled={disabled} onClick={() => chain().toggleStrike().run()} />
      <ToolButton icon={Code} label="Inline code" shortcut={`${mod}+E`} active={s.code} disabled={disabled} onClick={() => chain().toggleCode().run()} />
      <Divider />
      <ToolButton icon={List} label="Bulleted list" shortcut={`${mod}+Shift+8`} active={s.bulletList} disabled={disabled} onClick={() => chain().toggleBulletList().run()} />
      <ToolButton icon={ListOrdered} label="Numbered list" shortcut={`${mod}+Shift+7`} active={s.orderedList} disabled={disabled} onClick={() => chain().toggleOrderedList().run()} />
      <ToolButton icon={Quote} label="Quote" shortcut={`${mod}+Shift+B`} active={s.blockquote} disabled={disabled} onClick={() => chain().toggleBlockquote().run()} />
      <ToolButton icon={Minus} label="Divider line" disabled={disabled} onClick={() => chain().setHorizontalRule().run()} />
      <Divider />
      <ToolButton icon={RemoveFormatting} label="Clear formatting" disabled={disabled} onClick={() => chain().unsetAllMarks().clearNodes().run()} />
    </div>
  );
}
