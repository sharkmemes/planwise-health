import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Clock, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ParsedDayPlan } from "@/hooks/useClientReport";

interface Meal {
  id: string;
  time: string;
  label: string;
  items: string[];
  calories: number;
  completed: boolean;
}

interface MealTimelineProps {
  todayPlan?: ParsedDayPlan | null;
}

const mealTypeLabels: Record<string, string> = {
  breakfast: "Breakfast",
  morning_snack: "Morning Snack",
  lunch: "Lunch",
  afternoon_snack: "Afternoon Snack",
  dinner: "Dinner",
  evening_snack: "Evening Snack",
  supper: "Supper",
  snack: "Snack",
};

const fallbackMeals: Meal[] = [
  { id: "1", time: "8:00 AM", label: "Breakfast", items: ["No meal plan loaded yet"], calories: 0, completed: false },
];

const MealTimeline = ({ todayPlan }: MealTimelineProps) => {
  const derivedMeals = useMemo<Meal[]>(() => {
    if (!todayPlan?.meals?.length) return fallbackMeals;
    return todayPlan.meals.map((m, i) => ({
      id: String(i),
      time: m.time || "",
      label: mealTypeLabels[m.type] || m.type,
      items: m.items || [],
      calories: m.calories || 0,
      completed: false,
    }));
  }, [todayPlan]);

  const [meals, setMeals] = useState<Meal[]>(derivedMeals);

  // Sync when plan changes
  useMemo(() => {
    setMeals(derivedMeals);
  }, [derivedMeals]);

  const toggleMeal = (id: string) => {
    setMeals((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m))
    );
  };

  const hasRealData = todayPlan?.meals && todayPlan.meals.length > 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-lg font-semibold text-foreground">
          {hasRealData ? `Today's Plan — ${todayPlan?.day || ""}` : "Today's Timeline"}
        </h2>
        <span className="text-sm text-muted-foreground">
          {meals.filter((m) => m.completed).length}/{meals.length} completed
        </span>
      </div>

      {!hasRealData && (
        <div className="bg-muted/50 rounded-xl p-8 text-center">
          <Utensils className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No meal plan available yet</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Your nutritionist will upload your personalized plan</p>
        </div>
      )}

      {hasRealData && (
        <div className="relative">
          <div className="absolute left-[19px] top-4 bottom-4 w-px bg-border" />
          <div className="space-y-2">
            <AnimatePresence>
              {meals.map((meal, i) => (
                <motion.div
                  key={meal.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04, duration: 0.3, ease: [0.2, 0, 0, 1] }}
                  className="relative pl-12 group"
                >
                  <button
                    onClick={() => toggleMeal(meal.id)}
                    className={cn(
                      "absolute left-2 top-4 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-200 z-10",
                      meal.completed
                        ? "bg-primary border-primary"
                        : "bg-card border-border hover:border-primary"
                    )}
                  >
                    {meal.completed && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 25 }}
                      >
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </motion.div>
                    )}
                  </button>

                  <div
                    className={cn(
                      "rounded-xl p-4 surface-glow bg-card",
                      meal.completed && "opacity-60"
                    )}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h3
                        className={cn(
                          "font-medium text-foreground text-sm",
                          meal.completed && "line-through"
                        )}
                      >
                        {meal.label}
                      </h3>
                      {meal.time && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span className="text-xs font-mono-data">{meal.time}</span>
                        </div>
                      )}
                    </div>

                    <ul className="space-y-1 mb-3">
                      {meal.items.map((item, idx) => (
                        <li
                          key={idx}
                          className={cn(
                            "text-sm text-muted-foreground",
                            meal.completed && "line-through opacity-50"
                          )}
                        >
                          • {item}
                        </li>
                      ))}
                    </ul>

                    {meal.calories > 0 && (
                      <span className="text-xs font-mono-data bg-primary/10 text-primary px-2 py-1 rounded-md">
                        {meal.calories} kcal
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
};

export default MealTimeline;
