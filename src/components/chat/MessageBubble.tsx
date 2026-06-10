import { useState } from "react";
import { format } from "date-fns";
import { MoreHorizontal, Trash2, Pencil, FileText, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

type Message = {
  id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  media_name: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
};

export function MessageBubble({ message, mine }: { message: Message; mine: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content ?? "");
  const isDeleted = !!message.deleted_at;

  async function remove() {
    const { error } = await supabase
      .from("messages")
      .update({ deleted_at: new Date().toISOString(), content: null, media_url: null })
      .eq("id", message.id);
    if (error) toast.error(error.message);
  }
  async function saveEdit() {
    const { error } = await supabase
      .from("messages")
      .update({ content: draft, edited_at: new Date().toISOString() })
      .eq("id", message.id);
    if (error) toast.error(error.message);
    setEditing(false);
  }

  const time = format(new Date(message.created_at), "HH:mm");

  return (
    <div className={`group flex ${mine ? "justify-end" : "justify-start"} py-0.5`}>
      <div
        className={[
          "relative max-w-[78%] rounded-2xl px-3 py-2 shadow-sm",
          mine
            ? "bg-bubble-me text-bubble-me-foreground rounded-br-md"
            : "bg-bubble-them text-bubble-them-foreground rounded-bl-md",
        ].join(" ")}
      >
        {isDeleted ? (
          <p className="italic text-muted-foreground text-sm">This message was deleted</p>
        ) : (
          <>
            {message.media_url && message.media_type?.startsWith("image/") && (
              <img src={message.media_url} alt="" className="mb-1 max-h-80 rounded-lg" />
            )}
            {message.media_url && message.media_type?.startsWith("video/") && (
              <video src={message.media_url} controls className="mb-1 max-h-80 rounded-lg" />
            )}
            {message.media_url && message.media_type?.startsWith("audio/") && (
              <audio src={message.media_url} controls className="mb-1" />
            )}
            {message.media_url && !message.media_type?.match(/^(image|video|audio)\//) && (
              <a
                href={message.media_url}
                target="_blank"
                rel="noreferrer"
                className="mb-1 flex items-center gap-2 rounded-lg bg-black/5 px-2 py-2 text-sm hover:bg-black/10 dark:bg-white/10"
              >
                <FileText className="h-4 w-4" />
                <span className="truncate">{message.media_name ?? "Attachment"}</span>
              </a>
            )}

            {editing ? (
              <div className="flex items-center gap-2">
                <input
                  className="rounded-md bg-background px-2 py-1 text-sm text-foreground"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                  autoFocus
                />
                <button className="text-xs underline" onClick={saveEdit}>Save</button>
              </div>
            ) : (
              message.content && <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{message.content}</p>
            )}

            <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
              {message.edited_at && <span>edited</span>}
              <span>{time}</span>
              {mine && <Check className="h-3 w-3" />}
            </div>
          </>
        )}

        {mine && !isDeleted && !editing && (
          <div className="absolute -left-8 top-1/2 -translate-y-1/2 opacity-0 transition group-hover:opacity-100">
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full bg-card p-1 shadow hover:bg-accent">
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {message.content && (
                  <DropdownMenuItem onClick={() => setEditing(true)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={remove} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </div>
  );
}
