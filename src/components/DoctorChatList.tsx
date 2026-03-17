import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, User, Stethoscope, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChat, type ChatMessage } from "@/hooks/useChat";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Patient {
  client_id: string;
  profiles?: { full_name: string | null } | null;
}

interface DoctorChatListProps {
  clients: Patient[];
}

const DoctorChatList = ({ clients }: DoctorChatListProps) => {
  const { user } = useAuth();
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const { messages, sendMessage } = useChat(selectedPatient?.client_id || null);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage.mutate(input.trim());
    setInput("");
  };

  if (!selectedPatient) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Patient Messages</h2>
        {clients.length === 0 ? (
          <Card className="surface-glow">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No patients to message
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-2">
            {clients.map((c) => (
              <button
                key={c.client_id}
                onClick={() => setSelectedPatient(c)}
                className="flex items-center gap-3 p-4 rounded-xl bg-card surface-glow hover:bg-secondary/50 transition-colors text-left"
              >
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                  {(c.profiles?.full_name || "?")[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{c.profiles?.full_name || "Unknown Patient"}</p>
                  <p className="text-xs text-muted-foreground">Tap to open chat</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl surface-glow flex flex-col h-[calc(100vh-200px)]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center gap-3">
        <button onClick={() => setSelectedPatient(null)} className="p-1 rounded hover:bg-secondary">
          <ArrowLeft className="w-4 h-4 text-muted-foreground" />
        </button>
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
          {(selectedPatient.profiles?.full_name || "?")[0]?.toUpperCase()}
        </div>
        <span className="text-sm font-medium text-foreground">
          {selectedPatient.profiles?.full_name || "Patient"}
        </span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
        {messages.length === 0 && (
          <div className="text-center py-8 text-muted-foreground text-sm">No messages yet. Start the conversation!</div>
        )}
        {messages.map((msg: ChatMessage) => {
          const isMine = msg.sender_id === user?.id;
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={cn("flex gap-2", isMine ? "justify-end" : "justify-start")}
            >
              {!isMine && (
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <User className="w-3 h-3 text-primary" />
                </div>
              )}
              <div className="max-w-[85%]">
                <div className={cn("rounded-xl px-3.5 py-2.5 text-sm leading-relaxed", isMine ? "bg-primary text-primary-foreground" : "bg-secondary")}>
                  <p className="whitespace-pre-line">{msg.content}</p>
                </div>
                <span className="text-[10px] text-muted-foreground px-1">
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              {isMine && (
                <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Stethoscope className="w-3 h-3 text-accent-foreground" />
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Type a message..."
            className="flex-1 bg-secondary rounded-lg px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary/30 transition-shadow"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="bg-primary text-primary-foreground rounded-lg px-3 py-2.5 hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DoctorChatList;
