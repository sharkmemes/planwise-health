import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Meal {
  id: string;
  time: string;
  label: string;
  items: string[];
  macros: { p: number; c: number; f: number; cal: number };
  completed: boolean;
}

const initialMeals: Meal[] = [
  {
    id: "1",
    time: "7:00 AM",
    label: "Morning Routine",
    items: ["Warm water with lemon", "10 min light stretching"],
    macros: { p: 0, c: 2, f: 0, cal: 8 },
    completed: true,
  },
  {
    id: "2",
    time: "8:30 AM",
    label: "Breakfast",
    items: [
      "2 boiled eggs",
      "1 slice whole wheat toast",
      "½ avocado",
      "Black coffee (no sugar)",
    ],
    macros: { p: 22, c: 28, f: 18, cal: 362 },
    completed: true,
  },
  {
    id: "3",
    time: "11:00 AM",
    label: "Mid-Morning Snack",
    items: ["1 apple", "10 almonds"],
    macros: { p: 4, c: 25, f: 7, cal: 175 },
    completed: false,
  },
  {
    id: "4",
    time: "1:00 PM",
    label: "Lunch",
    items: [
      "Grilled chicken breast (150g)",
      "Brown rice (½ cup)",
      "Steamed vegetables",
      "Mixed green salad",
    ],
    macros: { p: 42, c: 38, f: 8, cal: 392 },
    completed: false,
  },
  {
    id: "5",
    time: "4:00 PM",
    label: "Afternoon Snack",
    items: ["Greek yogurt (low fat)", "1 tbsp chia seeds"],
    macros: { p: 15, c: 12, f: 5, cal: 153 },
    completed: false,
  },
  {
    id: "6",
    time: "7:00 PM",
    label: "Supper",
    items: [
      "Grilled fish fillet (150g)",
      "Sweet potato (medium)",
      "Sautéed spinach with garlic",
    ],
    macros: { p: 35, c: 32, f: 10, cal: 358 },
    completed: false,
  },
  {
    id: "7",
    time: "9:00 PM",
    label: "Evening Routine",
    items: ["Herbal tea (chamomile)", "5 min breathing exercises"],
    macros: { p: 0, c: 1, f: 0, cal: 4 },
    completed: false,
  },
];

const MealTimeline = () => {
  const [meals, setMeals] = useState(initialMeals);

  const toggleMeal = (id: string) => {
    setMeals((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m))
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-lg font-semibold text-foreground">Today's Timeline</h2>
        <span className="text-sm text-muted-foreground">
          {meals.filter((m) => m.completed).length}/{meals.length} completed
        </span>
      </div>

      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-[19px] top-4 bottom-4 w-px bg-border" />

        <div className="space-y-2">
          <AnimatePresence>
            {meals.map((meal, i) => (
              <motion.div
                key={meal.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04, duration: 0.3, ease: [0.2, 0, 0, 1] }}
                className={cn(
                  "relative pl-12 group"
                )}
              >
                {/* Timeline dot */}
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

                <motion.div
                  animate={{
                    backgroundColor: meal.completed
                      ? "hsl(162, 20%, 97%)"
                      : "hsl(0, 0%, 100%)",
                  }}
                  transition={{ duration: 0.2 }}
                  className="rounded-xl p-4 surface-glow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3
                        className={cn(
                          "font-medium text-foreground text-sm",
                          meal.completed && "line-through opacity-60"
                        )}
                      >
                        {meal.label}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span className="text-xs font-mono-data">{meal.time}</span>
                    </div>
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

                  {meal.macros.cal > 10 && (
                    <div className="flex gap-2">
                      {[
                        { label: "P", val: meal.macros.p },
                        { label: "C", val: meal.macros.c },
                        { label: "F", val: meal.macros.f },
                      ].map((m) => (
                        <span
                          key={m.label}
                          className="text-xs font-mono-data bg-muted text-muted-foreground px-2 py-1 rounded-md"
                        >
                          {m.label}: {m.val}g
                        </span>
                      ))}
                      <span className="text-xs font-mono-data bg-primary/10 text-primary px-2 py-1 rounded-md ml-auto">
                        {meal.macros.cal} kcal
                      </span>
                    </div>
                  )}
                </motion.div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default MealTimeline;
