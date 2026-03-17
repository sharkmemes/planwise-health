import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useClientReport } from "@/hooks/useClientReport";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Scale, Droplets, Dumbbell, SmilePlus, TrendingUp, TrendingDown,
  Minus, Loader2, Plus, Calendar,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const moodOptions = [
  { value: "great", emoji: "😄", label: "Great" },
  { value: "good", emoji: "🙂", label: "Good" },
  { value: "okay", emoji: "😐", label: "Okay" },
  { value: "low", emoji: "😔", label: "Low" },
  { value: "bad", emoji: "😩", label: "Bad" },
];

const ProgressPage = () => {
  const { user } = useAuth();
  const { parsed } = useClientReport();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split("T")[0];

  const [weight, setWeight] = useState("");
  const [water, setWater] = useState(0);
  const [exercise, setExercise] = useState(0);
  const [calories, setCalories] = useState("");
  const [mood, setMood] = useState("");
  const [notes, setNotes] = useState("");

  // Fetch today's log
  const { data: todayLog, isLoading: todayLoading } = useQuery({
    queryKey: ["daily-log-today", user?.id, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user!.id)
        .eq("log_date", today)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setWeight(data.weight_kg?.toString() || "");
        setWater(data.water_glasses || 0);
        setExercise(data.exercise_minutes || 0);
        setCalories(data.calories_consumed?.toString() || "");
        setMood(data.mood || "");
        setNotes(data.notes || "");
      }
      return data;
    },
    enabled: !!user,
  });

  // Fetch history (last 30 days)
  const { data: history } = useQuery({
    queryKey: ["daily-logs-history", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user!.id)
        .order("log_date", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        user_id: user!.id,
        log_date: today,
        weight_kg: weight ? parseFloat(weight) : null,
        water_glasses: water,
        exercise_minutes: exercise,
        calories_consumed: calories ? parseInt(calories) : 0,
        mood: mood || null,
        notes: notes || null,
      };

      if (todayLog) {
        const { error } = await supabase
          .from("daily_logs")
          .update(payload)
          .eq("id", todayLog.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("daily_logs").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast({ title: "Progress saved!", description: "Keep up the great work 💪" });
      queryClient.invalidateQueries({ queryKey: ["daily-log-today"] });
      queryClient.invalidateQueries({ queryKey: ["daily-logs-history"] });
    },
    onError: (err: any) => {
      toast({ title: "Error saving", description: err.message, variant: "destructive" });
    },
  });

  const calorieTarget = parsed?.calorie_target || 1800;
  const waterTarget = parsed?.water_intake_liters ? Math.round(parsed.water_intake_liters * 4) : 8;
  const weightTarget = parsed?.patient_details?.weight_kg ? parsed.patient_details.weight_kg - 5 : null;

  // Weight trend from history
  const weightHistory = (history || [])
    .filter((l: any) => l.weight_kg)
    .slice(0, 7)
    .reverse();

  const maxWeight = weightHistory.length > 0 ? Math.max(...weightHistory.map((w: any) => Number(w.weight_kg))) : 100;
  const minWeight = weightHistory.length > 0 ? Math.min(...weightHistory.map((w: any) => Number(w.weight_kg))) : 0;
  const weightRange = maxWeight - minWeight || 1;

  if (todayLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Progress Tracker</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Log your daily progress and track against your plan targets
        </p>
      </div>

      {/* Quick Log Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Weight */}
        <Card className="surface-glow">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Scale className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Weight</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="0.1"
                placeholder="0.0"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="h-10 font-mono-data text-lg"
              />
              <span className="text-sm text-muted-foreground">kg</span>
            </div>
            {weightTarget && (
              <p className="text-xs text-muted-foreground mt-2">
                Target: {weightTarget} kg
              </p>
            )}
          </CardContent>
        </Card>

        {/* Water */}
        <Card className="surface-glow">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Droplets className="w-4 h-4 text-info" />
              <span className="text-sm text-muted-foreground">Water</span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline" size="icon" className="h-8 w-8"
                onClick={() => setWater(Math.max(0, water - 1))}
              >
                <Minus className="w-3 h-3" />
              </Button>
              <span className="text-2xl font-semibold font-mono-data text-foreground min-w-[2ch] text-center">
                {water}
              </span>
              <Button
                variant="outline" size="icon" className="h-8 w-8"
                onClick={() => setWater(water + 1)}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                animate={{ width: `${Math.min((water / waterTarget) * 100, 100)}%` }}
                className="h-full bg-info rounded-full"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">{water}/{waterTarget} glasses</p>
          </CardContent>
        </Card>

        {/* Exercise */}
        <Card className="surface-glow">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Dumbbell className="w-4 h-4 text-accent" />
              <span className="text-sm text-muted-foreground">Exercise</span>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline" size="icon" className="h-8 w-8"
                onClick={() => setExercise(Math.max(0, exercise - 5))}
              >
                <Minus className="w-3 h-3" />
              </Button>
              <span className="text-2xl font-semibold font-mono-data text-foreground min-w-[2ch] text-center">
                {exercise}
              </span>
              <Button
                variant="outline" size="icon" className="h-8 w-8"
                onClick={() => setExercise(exercise + 5)}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">minutes today</p>
          </CardContent>
        </Card>

        {/* Calories */}
        <Card className="surface-glow">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground">Calories</span>
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                placeholder="0"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className="h-10 font-mono-data text-lg"
              />
              <span className="text-sm text-muted-foreground">kcal</span>
            </div>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                animate={{ width: `${Math.min(((parseInt(calories) || 0) / calorieTarget) * 100, 100)}%` }}
                className="h-full bg-primary rounded-full"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {calories || 0}/{calorieTarget} kcal
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Mood + Notes + Save */}
      <Card className="surface-glow">
        <CardContent className="p-4 space-y-4">
          <div>
            <span className="text-sm text-muted-foreground flex items-center gap-2 mb-3">
              <SmilePlus className="w-4 h-4" /> How are you feeling today?
            </span>
            <div className="flex gap-2">
              {moodOptions.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMood(m.value)}
                  className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                    mood === m.value
                      ? "bg-primary/10 ring-1 ring-primary"
                      : "bg-secondary hover:bg-secondary/80"
                  }`}
                >
                  <span className="text-xl">{m.emoji}</span>
                  <span className="text-[10px] text-muted-foreground">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">Notes (optional)</label>
            <Input
              placeholder="How did today go? Any symptoms?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="w-full"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : null}
            {todayLog ? "Update Today's Log" : "Save Today's Log"}
          </Button>
        </CardContent>
      </Card>

      {/* Weight Chart */}
      {weightHistory.length > 1 && (
        <Card className="surface-glow">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Scale className="w-4 h-4 text-muted-foreground" />
              Weight Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-40 flex items-end gap-1">
              {weightHistory.map((log: any, i: number) => {
                const h = ((Number(log.weight_kg) - minWeight) / weightRange) * 80 + 20;
                return (
                  <div key={log.id} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-mono-data text-muted-foreground">
                      {Number(log.weight_kg).toFixed(1)}
                    </span>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ delay: i * 0.05, duration: 0.4 }}
                      className="w-full max-w-[40px] bg-primary/60 rounded-t-md"
                    />
                    <span className="text-[9px] text-muted-foreground">
                      {new Date(log.log_date).toLocaleDateString("en", { weekday: "short" })}
                    </span>
                  </div>
                );
              })}
            </div>
            {weightTarget && (
              <p className="text-xs text-muted-foreground mt-3 text-center">
                Target: {weightTarget} kg
                {weightHistory.length > 0 && (
                  <>
                    {" "} • Current: {Number(weightHistory[weightHistory.length - 1].weight_kg).toFixed(1)} kg
                    {Number(weightHistory[weightHistory.length - 1].weight_kg) > weightTarget ? (
                      <TrendingDown className="inline w-3 h-3 ml-1 text-primary" />
                    ) : (
                      <span className="text-success ml-1">✓ On target!</span>
                    )}
                  </>
                )}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* History */}
      {history && history.length > 0 && (
        <Card className="surface-glow">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              Recent Logs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {history.slice(0, 10).map((log: any) => (
                <div key={log.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/30">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {new Date(log.log_date).toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" })}
                    </p>
                    <div className="flex gap-3 mt-1">
                      {log.weight_kg && (
                        <span className="text-xs text-muted-foreground">⚖️ {Number(log.weight_kg).toFixed(1)}kg</span>
                      )}
                      <span className="text-xs text-muted-foreground">💧 {log.water_glasses} glasses</span>
                      <span className="text-xs text-muted-foreground">🏃 {log.exercise_minutes}min</span>
                      {log.calories_consumed > 0 && (
                        <span className="text-xs text-muted-foreground">🔥 {log.calories_consumed}kcal</span>
                      )}
                    </div>
                  </div>
                  {log.mood && (
                    <span className="text-lg">
                      {moodOptions.find((m) => m.value === log.mood)?.emoji || ""}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ProgressPage;
