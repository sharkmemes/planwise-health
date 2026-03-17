import { motion } from "framer-motion";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const data = [
  { adherence: 90, cal: 1780 },
  { adherence: 75, cal: 1920 },
  { adherence: 85, cal: 1810 },
  { adherence: 60, cal: 2050 },
  { adherence: 95, cal: 1750 },
  { adherence: 80, cal: 1860 },
  { adherence: 0, cal: 0 }, // Today (incomplete)
];

const WeeklyOverview = () => {
  return (
    <div className="bg-card rounded-xl p-4 surface-glow">
      <h3 className="text-sm font-medium text-foreground mb-4">Weekly Overview</h3>
      <div className="grid grid-cols-7 gap-2">
        {days.map((day, i) => {
          const d = data[i];
          const isToday = i === 6;
          return (
            <div key={day} className="text-center">
              <span className="text-[11px] text-muted-foreground">{day}</span>
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
                style={{ originY: 1 }}
                className="mt-2 mx-auto w-full max-w-[32px] h-16 bg-muted rounded-md relative overflow-hidden"
              >
                {!isToday && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${d.adherence}%` }}
                    transition={{ delay: i * 0.05 + 0.3, duration: 0.4 }}
                    className="absolute bottom-0 left-0 right-0 bg-primary/70 rounded-md"
                  />
                )}
                {isToday && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] text-muted-foreground font-medium">
                      Now
                    </span>
                  </div>
                )}
              </motion.div>
              {!isToday && (
                <span className="text-[10px] font-mono-data text-muted-foreground mt-1 block">
                  {d.adherence}%
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WeeklyOverview;
