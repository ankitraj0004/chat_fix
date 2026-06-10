import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/chat/")({
  component: Empty,
});

function Empty() {
  return (
    <div className="hidden h-full place-items-center md:grid bg-chat-bg">
      <div className="text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-foreground">
          <MessageCircle className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">Your messages</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Pick a conversation from the left, or start a new chat by searching for someone.
        </p>
      </div>
    </div>
  );
}
