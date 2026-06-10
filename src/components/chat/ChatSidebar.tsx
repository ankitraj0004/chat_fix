import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "@tanstack/react-router";
import { MessageCircle, Plus, Search, User as UserIcon } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NewChatDialog } from "@/components/chat/NewChatDialog";

type Row = {
  id: string;
  last_message_at: string;
  type: string;
  other: { id: string; display_name: string; avatar_url: string | null; username: string | null } | null;
  preview: string | null;
};

export function ChatSidebar() {
  const { user } = useCurrentUser();
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { id?: string };
  const [conversations, setConversations] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [openNew, setOpenNew] = useState(false);

  async function load() {
    if (!user) return;
    const { data: convs } = await supabase
      .from("conversations")
      .select("id, type, last_message_at, conversation_members(user_id, profiles:user_id(id, display_name, avatar_url, username))")
      .order("last_message_at", { ascending: false });

    if (!convs) return;

    const ids = convs.map((c) => c.id);
    const { data: lastMsgs } = ids.length
      ? await supabase
          .from("messages")
          .select("conversation_id, content, media_type, created_at")
          .in("conversation_id", ids)
          .order("created_at", { ascending: false })
      : { data: [] as any[] };
    const previewMap = new Map<string, string>();
    for (const m of lastMsgs ?? []) {
      if (!previewMap.has(m.conversation_id)) {
        previewMap.set(
          m.conversation_id,
          m.content ?? (m.media_type ? `📎 ${m.media_type}` : ""),
        );
      }
    }

    const rows: Row[] = convs.map((c: any) => {
      const others = c.conversation_members.filter((m: any) => m.user_id !== user.id);
      const other = others[0]?.profiles ?? null;
      return {
        id: c.id,
        last_message_at: c.last_message_at,
        type: c.type,
        other,
        preview: previewMap.get(c.id) ?? null,
      };
    });
    setConversations(rows);
  }

  useEffect(() => {
    load();
    if (!user) return;
    const channel = supabase
      .channel("sidebar-convs")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversations" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const filtered = conversations.filter((c) => {
    if (!query) return true;
    return c.other?.display_name.toLowerCase().includes(query.toLowerCase());
  });

  return (
    <aside className="hidden h-full w-full max-w-sm flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <header className="flex items-center justify-between border-b border-sidebar-border px-4 py-3">
        <Link to="/chat" className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <MessageCircle className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold">chat_fix</span>
        </Link>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={() => setOpenNew(true)} aria-label="New chat">
            <Plus className="h-5 w-5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => navigate({ to: "/profile" })} aria-label="Profile">
            <UserIcon className="h-5 w-5" />
          </Button>
        </div>
      </header>

      <div className="px-3 py-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 rounded-full bg-sidebar-accent border-transparent"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            No chats yet.<br />
            <button onClick={() => setOpenNew(true)} className="mt-2 text-primary hover:underline">
              Start a new conversation
            </button>
          </div>
        ) : (
          <ul>
            {filtered.map((c) => {
              const active = params.id === c.id;
              const name = c.other?.display_name ?? "Unknown";
              return (
                <li key={c.id}>
                  <Link
                    to="/chat/$id"
                    params={{ id: c.id }}
                    className={`flex items-center gap-3 px-3 py-3 hover:bg-sidebar-accent ${active ? "bg-sidebar-accent" : ""}`}
                  >
                    <Avatar className="h-11 w-11">
                      <AvatarImage src={c.other?.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-accent text-accent-foreground">
                        {name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">{name}</p>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatDistanceToNowStrict(new Date(c.last_message_at), { addSuffix: false })}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{c.preview ?? "Say hi 👋"}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <NewChatDialog open={openNew} onOpenChange={setOpenNew} onCreated={(id) => navigate({ to: "/chat/$id", params: { id } })} />
    </aside>
  );
}
