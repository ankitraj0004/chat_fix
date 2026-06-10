import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChatSidebar } from "@/components/chat/ChatSidebar";

export const Route = createFileRoute("/_authenticated/chat")({
  component: ChatLayout,
});

function ChatLayout() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <ChatSidebar />
      <main className="flex-1 min-w-0 bg-chat-panel">
        <Outlet />
      </main>
    </div>
  );
}
