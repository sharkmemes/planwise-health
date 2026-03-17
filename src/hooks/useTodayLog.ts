import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface DailyLog {
  id: string;
  user_id: string;
  log_date: string;
  weight_kg: number | null;
  water_glasses: number | null;
  exercise_minutes: number | null;
  calories_consumed: number | null;
  mood: string | null;
  notes: string | null;
}

export function useTodayLog() {
  const { user } = useAuth();
  const today = new Date().toISOString().split("T")[0];

  const { data: todayLog, isLoading } = useQuery({
    queryKey: ["daily-log-today", user?.id, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user!.id)
        .eq("log_date", today)
        .maybeSingle();
      if (error) throw error;
      return data as DailyLog | null;
    },
    enabled: !!user,
  });

  return { todayLog, isLoading };
}

export function useWeekLogs() {
  const { user } = useAuth();

  const { data: weekLogs, isLoading } = useQuery({
    queryKey: ["daily-logs-week", user?.id],
    queryFn: async () => {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - 6);

      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user!.id)
        .gte("log_date", startDate.toISOString().split("T")[0])
        .lte("log_date", endDate.toISOString().split("T")[0])
        .order("log_date", { ascending: true });
      if (error) throw error;
      return data as DailyLog[];
    },
    enabled: !!user,
  });

  return { weekLogs: weekLogs || [], isLoading };
}
