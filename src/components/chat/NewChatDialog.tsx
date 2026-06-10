import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";

type Profile = { id: string; display_name: string; username: string | null; avatar_url: string | null };

export function NewChatDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (conversationId: string) => void;
}) {
  const { user } = useCurrentUser();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const t = setTimeout(async () => {
      setLoading(true);
      const query = supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .neq("id", user?.id ?? "")
        .limit(25);
      const { data } = q
        ? await query.or(`display_name.ilike.%${q}%,username.ilike.%${q}%`)
        : await query.order("created_at", { ascending: false });
      if (active) {
        setResults(data ?? []);
        setLoading(false);
      }
    }, 200);
    return () => { active = false; clearTimeout(t); };
  }, [q, open, user?.id]);

  async function startChat(p: Profile) {
    const { data, error } = await supabase.rpc("get_or_create_direct_conversation", { other_user: p.id });
    if (error) return toast.error(error.message);
    onCreated(data as string);
    onOpenChange(false);
    setQ("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>New conversation</DialogTitle></DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            placeholder="Search users by name or @username"
            className="pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="mt-2 max-h-80 overflow-y-auto">
          {loading ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">No users found.</p>
          ) : (
            <ul className="space-y-1">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => startChat(p)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-accent"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={p.avatar_url ?? undefined} />
                      <AvatarFallback className="bg-accent text-accent-foreground">
                        {p.display_name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.display_name}</p>
                      <p className="truncate text-xs text-muted-foreground">@{p.username}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
