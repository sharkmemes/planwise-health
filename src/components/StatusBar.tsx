import { motion } from "framer-motion";
import { Flame, Droplets, Dumbbell, TrendingDown } from "lucide-react";
import type { ParsedReport } from "@/hooks/useClientReport";
import { useTodayLog } from "@/hooks/useTodayLog";

interface StatusBarProps {
  parsedData?: ParsedReport | null;
}

const StatusBar = ({ parsedData }: StatusBarProps) => {
  const { todayLog } = useTodayLog();

  const calorieTarget = parsedData?.calorie_target || null;
  const waterTarget = parsedData?.water_intake_liters
    ? Math.round(parsedData.water_intake_liters * 4)
    : null;
  const currentWeight = todayLog?.weight_kg ?? parsedData?.patient_details?.weight_kg ?? null;
  const weightTarget = parsedData?.patient_details?.weight_kg
    ? parsedData.patient_details.weight_kg - 1
    : null;

  const stats = [
    {
      label: "Calories",
      current: todayLog?.calories_consumed || 0,
      target: calorieTarget,
      unit: "kcal",
      icon: Flame,
      color: "bg-primary",
    },
    {
      label: "Water",
      current: todayLog?.water_glasses || 0,
      target: waterTarget,
      unit: "glasses",
      icon: Droplets,
      color: "bg-info",
    },
    {
      label: "Exercise",
      current: todayLog?.exercise_minutes || 0,
      target: null,
      unit: "min",
      icon: Dumbbell,
      color: "bg-accent",
    },
    {
      label: "Weight",
      current: currentWeight,
      target: weightTarget,
      unit: "kg",
      icon: TrendingDown,
      color: "bg-success",
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat, i) => {
        const current = stat.current ?? 0;
        const pct = stat.target && stat.target > 0 ? Math.min((current / stat.target) * 100, 100) : 0;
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
              {stat.current !== null ? (
                <>
                  <span className="text-2xl font-semibold font-mono-data text-foreground">
                    {typeof stat.current === "number" ? stat.current.toLocaleString() : stat.current}
                  </span>
                  {stat.target ? (
                    <span className="text-sm text-muted-foreground">
                      / {stat.target} {stat.unit}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">{stat.unit}</span>
                  )}
                </>
              ) : (
                <span className="text-sm text-muted-foreground">No data yet</span>
              )}
            </div>
            {stat.target && (
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6, delay: i * 0.05 + 0.2, ease: [0.2, 0, 0, 1] }}
                  className={`h-full rounded-full ${stat.color}`}
                />
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
};

export default StatusBar;
