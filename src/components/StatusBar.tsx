import { motion } from "framer-motion";
import { Flame, Droplets, Dumbbell, TrendingDown } from "lucide-react";

const stats = [
  {
    label: "Calories",
    current: 1240,
    target: 1800,
    unit: "kcal",
    icon: Flame,
    color: "bg-primary",
  },
  {
    label: "Water",
    current: 5,
    target: 8,
    unit: "glasses",
    icon: Droplets,
    color: "bg-info",
  },
  {
    label: "Exercise",
    current: 25,
    target: 45,
    unit: "min",
    icon: Dumbbell,
    color: "bg-accent",
  },
  {
    label: "Weight",
    current: 91.2,
    target: 90,
    unit: "kg",
    icon: TrendingDown,
    color: "bg-success",
  },
];

const StatusBar = () => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat, i) => {
        const pct = Math.min((stat.current / stat.target) * 100, 100);
        return (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.3, ease: [0.2, 0, 0, 1] }}
            className="bg-card rounded-xl p-4 surface-glow"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">{stat.label}</span>
              <stat.icon className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="flex items-baseline gap-1 mb-3">
              <span className="text-2xl font-semibold font-mono-data text-foreground">
                {stat.current.toLocaleString()}
              </span>
              <span className="text-sm text-muted-foreground">
                / {stat.target} {stat.unit}
              </span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, delay: i * 0.05 + 0.2, ease: [0.2, 0, 0, 1] }}
                className={`h-full rounded-full ${stat.color}`}
              />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

export default StatusBar;
