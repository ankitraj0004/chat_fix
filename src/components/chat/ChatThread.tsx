import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, MoreVertical } from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { MessageComposer } from "@/components/chat/MessageComposer";

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  media_name: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
};

type Peer = { id: string; display_name: string; avatar_url: string | null; status: string | null; last_seen_at: string };

function dayLabel(d: Date) {
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "MMMM d, yyyy");
}

export function ChatThread({ conversationId }: { conversationId: string }) {
  const { user } = useCurrentUser();
  const [messages, setMessages] = useState<Message[]>([]);
  const [peer, setPeer] = useState<Peer | null>(null);
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    (async () => {
      // Load peer
      const { data: members } = await supabase
        .from("conversation_members")
        .select("user_id, profiles:user_id(id, display_name, avatar_url, status, last_seen_at)")
        .eq("conversation_id", conversationId);
      if (!active) return;
      const otherMember = members?.find((m: any) => m.user_id !== user.id) as any;
      setPeer(otherMember?.profiles ?? null);

      // Load messages
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(200);
      if (!active) return;
      setMessages(msgs ?? []);

      // mark read
      await supabase
        .from("conversation_members")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id);
    })();

    // Realtime channel: messages + typing presence
    const channel = supabase
      .channel(`conv:${conversationId}`, { config: { presence: { key: user.id } } })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          setMessages((prev) => (prev.some((m) => m.id === (payload.new as any).id) ? prev : [...prev, payload.new as Message]));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          setMessages((prev) => prev.map((m) => (m.id === (payload.new as any).id ? (payload.new as Message) : m)));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== (payload.old as any).id));
        },
      )
      .on("broadcast", { event: "typing" }, (msg) => {
        if (msg.payload?.userId !== user.id) {
          setTyping(true);
          window.clearTimeout((channel as any)._typingT);
          (channel as any)._typingT = window.setTimeout(() => setTyping(false), 2500);
        }
      })
      .subscribe();
    channelRef.current = channel;

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [conversationId, user?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, typing]);

  function emitTyping() {
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { userId: user?.id } });
  }

  if (!user) return null;

  let lastDay = "";

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 py-2.5">
        <Link to="/chat" className="md:hidden -ml-1 rounded-md p-1 hover:bg-accent">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar className="h-10 w-10">
          <AvatarImage src={peer?.avatar_url ?? undefined} />
          <AvatarFallback className="bg-accent text-accent-foreground">
            {peer?.display_name?.charAt(0).toUpperCase() ?? "?"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{peer?.display_name ?? "Chat"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {typing ? <span className="text-primary">typing…</span> : peer?.status ?? ""}
          </p>
        </div>
        <button className="rounded-md p-2 hover:bg-accent" aria-label="More">
          <MoreVertical className="h-4 w-4" />
        </button>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto bg-chat-bg px-3 py-4 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-1">
          {messages.map((m) => {
            const d = new Date(m.created_at);
            const day = dayLabel(d);
            const showDivider = day !== lastDay;
            lastDay = day;
            return (
              <div key={m.id}>
                {showDivider && (
                  <div className="my-4 flex justify-center">
                    <span className="rounded-full bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                      {day}
                    </span>
                  </div>
                )}
                <MessageBubble message={m} mine={m.sender_id === user.id} />
              </div>
            );
          })}
          {typing && (
            <div className="flex justify-start pt-1">
              <div className="flex gap-1 rounded-2xl bg-bubble-them px-4 py-3 shadow-sm">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
              </div>
            </div>
          )}
        </div>
      </div>

      <MessageComposer conversationId={conversationId} onTyping={emitTyping} />
    </div>
  );
}
