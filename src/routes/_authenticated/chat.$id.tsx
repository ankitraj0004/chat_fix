import { createFileRoute } from "@tanstack/react-router";
import { ChatThread } from "@/components/chat/ChatThread";

export const Route = createFileRoute("/_authenticated/chat/$id")({
  component: ChatRoute,
});

function ChatRoute() {
  const { id } = Route.useParams();
  return <ChatThread conversationId={id} />;
}
