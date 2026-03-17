import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, BellOff, Clock, Droplets, Dumbbell, Utensils, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ParsedReport } from "@/hooks/useClientReport";

interface Reminder {
  id: string;
  type: "meal" | "water" | "exercise";
  title: string;
  time: string;
  description: string;
  dismissed: boolean;
  active: boolean;
}

interface SmartRemindersProps {
  parsedData?: ParsedReport | null;
}

function parseTime(timeStr: string | null | undefined): { hours: number; minutes: number } | null {
  if (!timeStr) return null;
  const match = timeStr.match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)?/i);
  if (!match) return null;
  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2] || "0");
  const period = match[3]?.toUpperCase();
  if (period === "PM" && hours < 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return { hours, minutes };
}

function formatTimeUntil(targetH: number, targetM: number): string {
  const now = new Date();
  const target = new Date();
  target.setHours(targetH, targetM, 0, 0);
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) return "now";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remainMins = mins % 60;
  return `in ${hrs}h ${remainMins}m`;
}

const SmartReminders = ({ parsedData }: SmartRemindersProps) => {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [notificationsGranted, setNotificationsGranted] = useState(false);

  const buildReminders = useCallback(() => {
    if (!parsedData) return [];

    const items: Reminder[] = [];
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    // Get today's meal plan
    const todayName = now.toLocaleDateString("en-US", { weekday: "long" });
    const todayPlan = parsedData.meal_plan?.find(
      (d) => d.day.toLowerCase() === todayName.toLowerCase()
    ) || parsedData.meal_plan?.[0];

    if (todayPlan?.meals) {
      todayPlan.meals.forEach((meal, i) => {
        const parsed = parseTime(meal.time);
        if (!parsed) return;
        const mealMinutes = parsed.hours * 60 + parsed.minutes;
        const isUpcoming = mealMinutes > currentMinutes - 30;

        items.push({
          id: `meal-${i}`,
          type: "meal",
          title: meal.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          time: meal.time,
          description: meal.items.slice(0, 2).join(", ") + (meal.items.length > 2 ? "..." : ""),
          dismissed: false,
          active: isUpcoming && mealMinutes - currentMinutes <= 30 && mealMinutes - currentMinutes >= -15,
        });
      });
    }

    // Water reminders every 2 hours from 8am-8pm
    for (let h = 8; h <= 20; h += 2) {
      const waterMinutes = h * 60;
      items.push({
        id: `water-${h}`,
        type: "water",
        title: "Drink Water",
        time: `${h}:00 ${h < 12 ? "AM" : "PM"}`,
        description: `${parsedData.water_intake_liters || 2}L daily target`,
        dismissed: false,
        active: Math.abs(currentMinutes - waterMinutes) <= 15,
      });
    }

    // Exercise reminders from plan
    parsedData.exercise_plan?.forEach((ex, i) => {
      items.push({
        id: `exercise-${i}`,
        type: "exercise",
        title: ex.activity,
        time: ex.frequency,
        description: ex.duration,
        dismissed: false,
        active: false,
      });
    });

    return items;
  }, [parsedData]);

  useEffect(() => {
    setReminders(buildReminders());
    const interval = setInterval(() => setReminders(buildReminders()), 60000);
    return () => clearInterval(interval);
  }, [buildReminders]);

  useEffect(() => {
    if ("Notification" in window) {
      setNotificationsGranted(Notification.permission === "granted");
    }
  }, []);

  const requestNotifications = async () => {
    if ("Notification" in window) {
      const result = await Notification.requestPermission();
      setNotificationsGranted(result === "granted");
    }
  };

  const dismiss = (id: string) => {
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, dismissed: true } : r)));
  };

  // Send browser notification for active reminders
  useEffect(() => {
    if (!notificationsGranted || !enabled) return;
    const active = reminders.filter((r) => r.active && !r.dismissed);
    active.forEach((r) => {
      new Notification(`NutriCare: ${r.title}`, {
        body: r.description,
        icon: "/favicon.ico",
      });
    });
  }, [reminders, notificationsGranted, enabled]);

  const iconMap = {
    meal: Utensils,
    water: Droplets,
    exercise: Dumbbell,
  };

  const colorMap = {
    meal: "text-primary",
    water: "text-info",
    exercise: "text-accent",
  };

  const upcomingReminders = reminders
    .filter((r) => !r.dismissed)
    .sort((a, b) => {
      if (a.active && !b.active) return -1;
      if (!a.active && b.active) return 1;
      return 0;
    })
    .slice(0, 8);

  if (!parsedData) {
    return (
      <div className="bg-card rounded-xl p-6 surface-glow text-center">
        <Bell className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">Reminders will appear once your nutrition plan is loaded</p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl surface-glow">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-foreground">Smart Reminders</span>
        </div>
        <div className="flex items-center gap-2">
          {!notificationsGranted && (
            <button
              onClick={requestNotifications}
              className="text-xs text-primary hover:underline"
            >
              Enable notifications
            </button>
          )}
          <button
            onClick={() => setEnabled(!enabled)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            {enabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="p-3 space-y-2 max-h-[400px] overflow-y-auto">
        <AnimatePresence>
          {upcomingReminders.map((reminder) => {
            const Icon = iconMap[reminder.type];
            const timeInfo = parseTime(reminder.time);
            const timeLabel = timeInfo
              ? formatTimeUntil(timeInfo.hours, timeInfo.minutes)
              : reminder.time;

            return (
              <motion.div
                key={reminder.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8, height: 0 }}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-lg transition-colors",
                  reminder.active
                    ? "bg-primary/10 ring-1 ring-primary/20"
                    : "bg-secondary/30"
                )}
              >
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center bg-card", colorMap[reminder.type])}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground truncate">{reminder.title}</p>
                    {reminder.active && (
                      <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-medium">
                        NOW
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{reminder.description}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-[11px] font-mono-data text-muted-foreground">{timeLabel}</span>
                  <button
                    onClick={() => dismiss(reminder.id)}
                    className="text-muted-foreground hover:text-foreground transition-colors p-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {upcomingReminders.length === 0 && (
          <div className="text-center py-6">
            <Check className="w-6 h-6 text-success mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">All caught up!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SmartReminders;
