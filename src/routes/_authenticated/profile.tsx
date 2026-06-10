import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({
    id: "",
    display_name: "",
    username: "",
    status: "",
    avatar_url: "",
  });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (data) setProfile({
        id: data.id,
        display_name: data.display_name ?? "",
        username: data.username ?? "",
        status: data.status ?? "",
        avatar_url: data.avatar_url ?? "",
      });
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      display_name: profile.display_name,
      username: profile.username,
      status: profile.status,
    }).eq("id", profile.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profile saved");
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (loading) return <div className="p-10 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <Link to="/chat" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to chats
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Your profile</h1>

      <div className="mt-8 flex items-center gap-4">
        <Avatar className="h-20 w-20">
          <AvatarImage src={profile.avatar_url} />
          <AvatarFallback className="bg-accent text-accent-foreground text-xl">
            {profile.display_name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium">{profile.display_name}</p>
          <p className="text-sm text-muted-foreground">@{profile.username}</p>
        </div>
      </div>

      <div className="mt-8 space-y-5">
        <div>
          <Label htmlFor="dn">Display name</Label>
          <Input id="dn" value={profile.display_name} onChange={(e) => setProfile({ ...profile, display_name: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="un">Username</Label>
          <Input id="un" value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="st">Status</Label>
          <Textarea id="st" rows={3} value={profile.status} onChange={(e) => setProfile({ ...profile, status: e.target.value })} />
        </div>
        <div className="flex gap-3">
          <Button onClick={save} disabled={saving}>Save changes</Button>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}
