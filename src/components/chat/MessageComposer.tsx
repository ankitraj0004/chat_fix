import { useRef, useState } from "react";
import { Paperclip, Send, Smile } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";

const EMOJI = ["😀","😂","😍","🥰","😎","🤔","👍","🙏","🔥","🎉","❤️","💯","😢","😮","👏","🚀","✨","☕","🍕","🎵"];

export function MessageComposer({
  conversationId,
  onTyping,
}: {
  conversationId: string;
  onTyping: () => void;
}) {
  const { user } = useCurrentUser();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function send(opts?: { media_url?: string; media_type?: string; media_name?: string }) {
    if (!user) return;
    const content = text.trim();
    if (!content && !opts?.media_url) return;
    setSending(true);
    const { error } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: content || null,
      media_url: opts?.media_url ?? null,
      media_type: opts?.media_type ?? null,
      media_name: opts?.media_name ?? null,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 20 * 1024 * 1024) return toast.error("Max 20MB");
    const path = `${user.id}/${conversationId}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from("chat-media").upload(path, file);
    if (upErr) return toast.error(upErr.message);
    const { data } = await supabase.storage.from("chat-media").createSignedUrl(path, 60 * 60 * 24 * 365);
    if (!data?.signedUrl) return toast.error("Upload failed");
    await send({ media_url: data.signedUrl, media_type: file.type, media_name: file.name });
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="border-t border-sidebar-border bg-sidebar px-3 py-2.5">
      <form
        onSubmit={(e) => { e.preventDefault(); void send(); }}
        className="mx-auto flex max-w-3xl items-end gap-2"
      >
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" size="icon" variant="ghost" aria-label="Emoji">
              <Smile className="h-5 w-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2">
            <div className="grid grid-cols-8 gap-1">
              {EMOJI.map((e) => (
                <button
                  type="button"
                  key={e}
                  onClick={() => setText((t) => t + e)}
                  className="rounded-md p-1 text-lg hover:bg-accent"
                >{e}</button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Button type="button" size="icon" variant="ghost" aria-label="Attach" onClick={() => fileRef.current?.click()}>
          <Paperclip className="h-5 w-5" />
        </Button>
        <input ref={fileRef} type="file" hidden onChange={handleFile} />

        <textarea
          value={text}
          onChange={(e) => { setText(e.target.value); onTyping(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); }
          }}
          placeholder="Type a message"
          rows={1}
          className="min-h-10 max-h-40 flex-1 resize-none rounded-2xl border border-transparent bg-card px-4 py-2.5 text-sm shadow-sm outline-none focus:border-ring"
        />

        <Button type="submit" size="icon" disabled={sending} aria-label="Send" className="rounded-full">
          <Send className="h-5 w-5" />
        </Button>
      </form>
    </div>
  );
}
