import { motion } from "framer-motion";
import { Lightbulb, X } from "lucide-react";
import { useState, useMemo } from "react";

const defaultTips = [
  "Drink warm water first thing in the morning",
  "Do not skip meals, even if not hungry",
  "Limit processed and packaged foods",
];

interface HealthTipsProps {
  recommendations?: string[];
}

const HealthTips = ({ recommendations }: HealthTipsProps) => {
  const [visible, setVisible] = useState(true);

  const tips = useMemo(() => {
    return recommendations?.length ? recommendations : defaultTips;
  }, [recommendations]);

  const [currentTip] = useState(() => Math.floor(Math.random() * tips.length));

  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="bg-accent/10 border border-accent/20 rounded-xl p-4 flex items-start gap-3"
    >
      <Lightbulb className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
      <div className="flex-1">
        <span className="text-xs font-medium text-accent uppercase tracking-wider">
          {recommendations?.length ? "From Your Report" : "Daily Tip"}
        </span>
        <p className="text-sm text-foreground mt-1">{tips[currentTip % tips.length]}</p>
      </div>
      <button
        onClick={() => setVisible(false)}
        className="text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
};

export default HealthTips;
