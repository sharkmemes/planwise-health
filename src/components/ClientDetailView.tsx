import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Flame, Droplets, Dumbbell, TrendingDown, TrendingUp,
  Scale, Loader2, Utensils, Calendar, SmilePlus, Upload, FileUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ClientDetailViewProps {
  clientId: string;
  clientName: string;
  onBack: () => void;
}

const moodEmoji: Record<string, string> = {
  great: "😄",
  good: "🙂",
  okay: "😐",
  bad: "😞",
  terrible: "😢",
};

const ClientDetailView = ({ clientId, clientName, onBack }: ClientDetailViewProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  // Fetch client's active report
  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ["client-report-detail", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_reports")
        .select("*")
        .eq("client_id", clientId)
        .eq("status", "active")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Fetch last 14 days of logs
  const { data: logs, isLoading: logsLoading } = useQuery({
    queryKey: ["client-logs-detail", clientId],
    queryFn: async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 13);
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", clientId)
        .gte("log_date", startDate.toISOString().split("T")[0])
        .order("log_date", { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const parsed = report?.parsed_data as any;
  const isLoading = reportLoading || logsLoading;
  const recentLogs = logs || [];

  // Compute adherence stats
  const totalDays = recentLogs.length || 1;
  const daysWithCalories = recentLogs.filter((l) => l.calories_consumed && l.calories_consumed > 0).length;
  const daysWithExercise = recentLogs.filter((l) => l.exercise_minutes && l.exercise_minutes > 0).length;
  const daysWithWater = recentLogs.filter((l) => l.water_glasses && l.water_glasses > 0).length;

  const calorieAdherence = Math.round((daysWithCalories / totalDays) * 100);
  const exerciseAdherence = Math.round((daysWithExercise / totalDays) * 100);
  const waterAdherence = Math.round((daysWithWater / totalDays) * 100);

  const avgCalories = daysWithCalories > 0
    ? Math.round(recentLogs.reduce((s, l) => s + (l.calories_consumed || 0), 0) / daysWithCalories)
    : 0;
  const avgWater = daysWithWater > 0
    ? Math.round((recentLogs.reduce((s, l) => s + (l.water_glasses || 0), 0) / daysWithWater) * 10) / 10
    : 0;
  const avgExercise = daysWithExercise > 0
    ? Math.round(recentLogs.reduce((s, l) => s + (l.exercise_minutes || 0), 0) / daysWithExercise)
    : 0;

  // Weight trend
  const logsWithWeight = recentLogs.filter((l) => l.weight_kg !== null);
  const latestWeight = logsWithWeight.length > 0 ? logsWithWeight[logsWithWeight.length - 1].weight_kg : null;
  const firstWeight = logsWithWeight.length > 1 ? logsWithWeight[0].weight_kg : null;
  const weightDelta = latestWeight && firstWeight ? Number((Number(latestWeight) - Number(firstWeight)).toFixed(1)) : null;

  const initials = clientName
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "??";

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.type !== "application/pdf") {
      toast({ title: "Invalid file", description: "Please upload a PDF file.", variant: "destructive" });
      return;
    }

    setUploading(true);
    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("reports").upload(filePath, file);

    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("reports").getPublicUrl(filePath);
    const { error: insertError } = await supabase.from("patient_reports").insert({
      nutritionist_id: user.id,
      client_id: clientId,
      file_url: urlData.publicUrl,
      file_name: file.name,
      status: "pending",
    });

    if (insertError) {
      toast({ title: "Error saving report", description: insertError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    toast({ title: "Report uploaded", description: `Parsing ${file.name} with AI...` });

    // Trigger AI parsing
    const { data: insertedReport } = await supabase
      .from("patient_reports")
      .select("id")
      .eq("nutritionist_id", user.id)
      .eq("client_id", clientId)
      .eq("file_name", file.name)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (insertedReport) {
      const { error: parseError } = await supabase.functions.invoke("parse-report", {
        body: { report_id: insertedReport.id },
      });

      if (parseError) {
        toast({ title: "Parsing failed", description: "Could not extract data from the PDF.", variant: "destructive" });
      } else {
        toast({ title: "Report parsed!", description: "Meal plans and nutrition data extracted successfully." });
      }
    }

    queryClient.invalidateQueries({ queryKey: ["client-report-detail", clientId] });
    queryClient.invalidateQueries({ queryKey: ["patient-reports"] });
    queryClient.invalidateQueries({ queryKey: ["all-assignments"] });
    setUploading(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack} className="h-9 w-9">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
              {initials}
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">{clientName}</h2>
              <p className="text-sm text-muted-foreground">
                {parsed?.calorie_target ? `${parsed.calorie_target} kcal target` : "No active plan"}
                {report?.created_at && ` • Plan since ${new Date(report.created_at).toLocaleDateString()}`}
              </p>
            </div>
          </div>
        </div>
        <label className="cursor-pointer">
          <Button variant="outline" size="sm" asChild disabled={uploading}>
            <span className="flex items-center gap-2">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {uploading ? "Uploading..." : "Upload Report"}
            </span>
          </Button>
          <input
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={handleFileUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Adherence Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Calorie Tracking", value: `${calorieAdherence}%`, sub: `avg ${avgCalories} kcal/day`, icon: Flame, color: "bg-primary" },
              { label: "Water Intake", value: `${waterAdherence}%`, sub: `avg ${avgWater} glasses/day`, icon: Droplets, color: "bg-info" },
              { label: "Exercise", value: `${exerciseAdherence}%`, sub: `avg ${avgExercise} min/day`, icon: Dumbbell, color: "bg-accent" },
              {
                label: "Weight",
                value: latestWeight ? `${latestWeight} kg` : "No data",
                sub: weightDelta !== null ? `${weightDelta > 0 ? "+" : ""}${weightDelta} kg (14d)` : "Not enough data",
                icon: Scale,
                color: "bg-success",
              },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
                className="bg-card rounded-xl p-4 surface-glow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">{stat.label}</span>
                  <stat.icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <p className="text-2xl font-semibold font-mono-data text-foreground">{stat.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
              </motion.div>
            ))}
          </div>

          {/* Daily Log History */}
          <Card className="surface-glow">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Daily Log History (Last 14 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentLogs.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No logs recorded yet</p>
              ) : (
                <div className="space-y-1.5">
                  {[...recentLogs].reverse().map((log: any) => {
                    const dateLabel = new Date(log.log_date + "T00:00:00").toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    });
                    const calPct = parsed?.calorie_target && log.calories_consumed
                      ? Math.round((log.calories_consumed / parsed.calorie_target) * 100)
                      : null;

                    return (
                      <div
                        key={log.id}
                        className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-secondary/50 transition-colors text-sm"
                      >
                        <span className="w-28 flex-shrink-0 text-muted-foreground text-xs">{dateLabel}</span>

                        <div className="flex items-center gap-1.5 w-24">
                          <Flame className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="font-mono-data">
                            {log.calories_consumed || "–"}
                          </span>
                          {calPct !== null && (
                            <Badge
                              variant={calPct >= 80 && calPct <= 120 ? "default" : "secondary"}
                              className="text-[10px] px-1.5 py-0"
                            >
                              {calPct}%
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 w-16">
                          <Droplets className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="font-mono-data">{log.water_glasses ?? "–"}</span>
                        </div>

                        <div className="flex items-center gap-1.5 w-20">
                          <Dumbbell className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="font-mono-data">
                            {log.exercise_minutes ? `${log.exercise_minutes}m` : "–"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 w-16">
                          <Scale className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="font-mono-data">{log.weight_kg ?? "–"}</span>
                        </div>

                        {log.mood && (
                          <span className="text-base" title={log.mood}>
                            {moodEmoji[log.mood] || "🙂"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Meal Plan from Report */}
          {parsed?.meal_plan && parsed.meal_plan.length > 0 && (
            <Card className="surface-glow">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Utensils className="w-4 h-4" />
                  Assigned Meal Plan
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {parsed.meal_plan.map((day: any, i: number) => (
                    <div key={i} className="rounded-lg bg-secondary/40 p-3">
                      <p className="text-sm font-medium text-foreground mb-2">{day.day}</p>
                      <div className="space-y-1.5">
                        {day.meals?.map((meal: any, j: number) => (
                          <div key={j} className="text-xs">
                            <span className="text-muted-foreground font-medium">{meal.type} ({meal.time})</span>
                            <p className="text-foreground mt-0.5">
                              {meal.items?.join(", ") || "No items"}
                              {meal.calories ? ` • ${meal.calories} kcal` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          {parsed?.recommendations && parsed.recommendations.length > 0 && (
            <Card className="surface-glow">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {parsed.recommendations.map((rec: string, i: number) => (
                    <li key={i} className="text-sm text-muted-foreground flex gap-2">
                      <span className="text-primary font-bold">•</span>
                      {rec}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default ClientDetailView;
