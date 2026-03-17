import { motion } from "framer-motion";
import { useWeekLogs } from "@/hooks/useTodayLog";
import { BarChart3 } from "lucide-react";
import type { ParsedReport } from "@/hooks/useClientReport";

interface WeeklyOverviewProps {
  parsedData?: ParsedReport | null;
}

const WeeklyOverview = ({ parsedData }: WeeklyOverviewProps) => {
  const { weekLogs, isLoading } = useWeekLogs();
  const calorieTarget = parsedData?.calorie_target || null;

  // Build 7-day structure (Mon-Sun or last 7 days)
  const days: { label: string; date: string; calories: number; isToday: boolean }[] = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const log = weekLogs.find((l) => l.log_date === dateStr);
    days.push({
      label: d.toLocaleDateString("en", { weekday: "short" }),
      date: dateStr,
      calories: log?.calories_consumed || 0,
      isToday: i === 0,
    });
  }

  const hasAnyData = days.some((d) => d.calories > 0);
  const maxCal = calorieTarget || Math.max(...days.map((d) => d.calories), 1);

  return (
    <div className="bg-card rounded-xl p-4 surface-glow">
      <h3 className="text-sm font-medium text-foreground mb-4">Weekly Overview</h3>

      {!hasAnyData && !isLoading ? (
        <div className="text-center py-6">
          <BarChart3 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground">Log your daily calories to see weekly trends</p>
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-2">
          {days.map((day, i) => {
            const pct = maxCal > 0 ? Math.min((day.calories / maxCal) * 100, 100) : 0;
            return (
              <div key={day.date} className="text-center">
                <span className="text-[11px] text-muted-foreground">{day.label}</span>
                <motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  style={{ originY: 1 }}
                  className="mt-2 mx-auto w-full max-w-[32px] h-16 bg-muted rounded-md relative overflow-hidden"
                >
                  {day.isToday && day.calories === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-[10px] text-muted-foreground font-medium">Now</span>
                    </div>
                  ) : (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{ delay: i * 0.05 + 0.3, duration: 0.4 }}
                      className="absolute bottom-0 left-0 right-0 bg-primary/70 rounded-md"
                    />
                  )}
                </motion.div>
                {day.calories > 0 && (
                  <span className="text-[10px] font-mono-data text-muted-foreground mt-1 block">
                    {day.calories}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WeeklyOverview;
