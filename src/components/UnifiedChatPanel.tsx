import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, Bot, User, FileText, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useChat, type ChatMessage } from "@/hooks/useChat";
import type { ParsedReport } from "@/hooks/useClientReport";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: string;
}

interface UnifiedChatPanelProps {
  parsedData?: ParsedReport | null;
  doctorId?: string | null;
  doctorName?: string;
}

const UnifiedChatPanel = ({ parsedData, doctorId, doctorName }: UnifiedChatPanelProps) => {
  const { user } = useAuth();
  const [mode, setMode] = useState<"ai" | "doctor">(doctorId ? "doctor" : "ai");
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // AI messages
  const aiGreeting = parsedData
    ? "Hello! I have your nutrition plan loaded. Ask me anything about your meals, targets, or recommendations."
    : "Hello! Once your nutritionist uploads your plan, I'll be able to answer questions about it.";

  const [aiMessages, setAiMessages] = useState<Message[]>([
    { id: "1", role: "assistant", content: aiGreeting },
  ]);

  // Doctor chat
  const { messages: doctorMessages, sendMessage } = useChat(doctorId || null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [aiMessages, doctorMessages, mode]);

  const handleSendAI = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: input.trim() };
    setAiMessages((prev) => [...prev, userMsg]);
    const question = input.trim();
    setInput("");
    setIsTyping(true);

    try {
      const { data, error } = await supabase.functions.invoke("ai-chat", {
        body: { question, parsed_data: parsedData },
      });
      setAiMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: error
            ? "Sorry, I couldn't process that. Please try again."
            : data?.answer || "I'm not sure. Try asking about your meals or recommendations.",
          source: data?.source,
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    }
    setIsTyping(false);
  };

  const handleSendDoctor = () => {
    if (!input.trim() || !doctorId) return;
    sendMessage.mutate(input.trim());
    setInput("");
  };

  const handleSend = () => {
    if (mode === "ai") handleSendAI();
    else handleSendDoctor();
  };

  const renderAIMessages = () =>
    aiMessages.map((msg) => (
      <motion.div
        key={msg.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={cn("flex gap-2", msg.role === "user" ? "justify-end" : "justify-start")}
      >
        {msg.role === "assistant" && (
          <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Bot className="w-3 h-3 text-primary" />
          </div>
        )}
        <div className="max-w-[85%]">
          <div className={cn("rounded-xl px-3.5 py-2.5 text-sm leading-relaxed", msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-card surface-elevated")}>
            <p className="whitespace-pre-line">{msg.content}</p>
          </div>
          {msg.source && (
            <div className="flex items-center gap-1 mt-1.5 px-1">
              <FileText className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Source: {msg.source}</span>
            </div>
          )}
        </div>
        {msg.role === "user" && (
          <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
            <User className="w-3 h-3 text-secondary-foreground" />
          </div>
        )}
      </motion.div>
    ));

  const renderDoctorMessages = () =>
    doctorMessages.map((msg: ChatMessage) => {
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
            <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Stethoscope className="w-3 h-3 text-accent-foreground" />
            </div>
          )}
          <div className="max-w-[85%]">
            <div className={cn("rounded-xl px-3.5 py-2.5 text-sm leading-relaxed", isMine ? "bg-primary text-primary-foreground" : "bg-card surface-elevated")}>
              <p className="whitespace-pre-line">{msg.content}</p>
            </div>
            <span className="text-[10px] text-muted-foreground px-1">
              {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          {isMine && (
            <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
              <User className="w-3 h-3 text-secondary-foreground" />
            </div>
          )}
        </motion.div>
      );
    });

  const isInputDisabled = mode === "ai" ? !parsedData : !doctorId;

  return (
    <div className="bg-card rounded-xl surface-glow flex flex-col h-[600px] lg:h-full">
      {/* Header with toggle */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="flex bg-secondary rounded-lg p-0.5">
            <button
              onClick={() => setMode("ai")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                mode === "ai" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Bot className="w-3 h-3 inline mr-1" />
              AI Assistant
            </button>
            <button
              onClick={() => setMode("doctor")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                mode === "doctor" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Stethoscope className="w-3 h-3 inline mr-1" />
              {doctorName || "Doctor"}
            </button>
          </div>
          <span className="ml-auto text-xs text-success flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse-soft" />
            {mode === "ai" ? "Online" : "Chat"}
          </span>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
        {mode === "ai" ? renderAIMessages() : renderDoctorMessages()}
        {mode === "ai" && isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2 items-start">
            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Bot className="w-3 h-3 text-primary" />
            </div>
            <div className="bg-card surface-elevated rounded-xl px-4 py-3">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }} className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
                ))}
              </div>
            </div>
          </motion.div>
        )}
        {mode === "doctor" && !doctorId && (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No doctor assigned yet. Contact your admin to get connected with a nutritionist.
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={mode === "ai" ? (parsedData ? "Ask about your plan..." : "Waiting for your plan...") : (doctorId ? "Message your doctor..." : "No doctor assigned")}
            disabled={isInputDisabled}
            className="flex-1 bg-secondary rounded-lg px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary/30 transition-shadow disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || (mode === "ai" && isTyping) || isInputDisabled}
            className="bg-primary text-primary-foreground rounded-lg px-3 py-2.5 hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2 px-1">
          {mode === "ai" ? "Responses based on your nutrition report." : "Messages are end-to-end between you and your doctor."}
        </p>
      </div>
    </div>
  );
};

export default UnifiedChatPanel;
