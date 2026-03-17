import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, Bot, User, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: string;
}

const initialMessages: Message[] = [
  {
    id: "1",
    role: "assistant",
    content:
      "Good morning! Based on your plan, you've completed breakfast nicely. Your mid-morning snack is coming up at 11:00 AM — 1 apple and 10 almonds. Remember to drink a glass of water before your snack.",
  },
];

const mockResponses: Record<string, { content: string; source?: string }> = {
  "what should i eat tonight": {
    content:
      "For supper tonight (7:00 PM), your plan recommends:\n\n• Grilled fish fillet (150g)\n• Sweet potato (medium)\n• Sautéed spinach with garlic\n\nThis provides 35g protein, 32g carbs, and 10g fat — totaling 358 kcal. Make sure to have it before 8 PM as recommended.",
    source: "Week 1 Meal Plan — Supper Schedule",
  },
  "why am i avoiding milk": {
    content:
      "Based on your nutritionist's assessment, you have a noted lactose intolerance. Your report indicates digestive discomfort with dairy products. Greek yogurt (low-fat) is included as it's generally better tolerated due to lower lactose content from fermentation.",
    source: "Assessment — Food Intolerances Section",
  },
};

const AIChatPanel = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const key = input.trim().toLowerCase();
      const match = Object.entries(mockResponses).find(([k]) => key.includes(k));
      const response: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: match
          ? match[1].content
          : "Based on your nutritional plan, I'd recommend staying within your prescribed meal schedule. Your next meal is coming up — would you like me to share the details?",
        source: match ? match[1].source : undefined,
      };
      setMessages((prev) => [...prev, response]);
      setIsTyping(false);
    }, 1200);
  };

  return (
    <div className="bg-card rounded-xl surface-glow flex flex-col h-[600px] lg:h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
          <Bot className="w-3.5 h-3.5 text-primary" />
        </div>
        <span className="text-sm font-medium text-foreground">AI Consultant</span>
        <span className="ml-auto text-xs text-success flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse-soft" />
          Online
        </span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "flex gap-2",
              msg.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {msg.role === "assistant" && (
              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Bot className="w-3 h-3 text-primary" />
              </div>
            )}
            <div className="max-w-[85%]">
              <div
                className={cn(
                  "rounded-xl px-3.5 py-2.5 text-sm leading-relaxed",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card surface-elevated"
                )}
              >
                <p className="whitespace-pre-line">{msg.content}</p>
              </div>
              {msg.source && (
                <div className="flex items-center gap-1 mt-1.5 px-1">
                  <FileText className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    Source: {msg.source}
                  </span>
                </div>
              )}
            </div>
            {msg.role === "user" && (
              <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-0.5">
                <User className="w-3 h-3 text-secondary-foreground" />
              </div>
            )}
          </motion.div>
        ))}
        {isTyping && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-2 items-start"
          >
            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Bot className="w-3 h-3 text-primary" />
            </div>
            <div className="bg-card surface-elevated rounded-xl px-4 py-3">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                    className="w-1.5 h-1.5 rounded-full bg-muted-foreground"
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Ask about your plan..."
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
        <p className="text-[11px] text-muted-foreground mt-2 px-1">
          Responses are based on your nutritionist's report.
        </p>
      </div>
    </div>
  );
};

export default AIChatPanel;
