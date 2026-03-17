import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface ParsedMeal {
  type: string;
  time: string;
  items: string[];
  calories?: number;
}

export interface ParsedDayPlan {
  day: string;
  meals: ParsedMeal[];
}

export interface ParsedReport {
  patient_details: {
    age?: number;
    weight_kg?: number;
    height_cm?: number;
    bmi?: number;
    conditions?: string[];
  };
  calorie_target: number | null;
  macros: {
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    fiber_g: number | null;
  };
  meal_plan: ParsedDayPlan[];
  exercise_plan: {
    activity: string;
    frequency: string;
    duration: string;
  }[];
  recommendations: string[];
  water_intake_liters: number | null;
}

export function useClientReport() {
  const { user } = useAuth();

  const { data: report, isLoading } = useQuery({
    queryKey: ["client-report", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_reports")
        .select("*")
        .eq("client_id", user!.id)
        .eq("status", "active")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const parsed = report?.parsed_data as unknown as ParsedReport | null;

  // Get today's day name
  const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todayPlan = parsed?.meal_plan?.find(
    (d) => d.day.toLowerCase() === todayName.toLowerCase()
  ) || parsed?.meal_plan?.[0] || null;

  return {
    report,
    parsed,
    todayPlan,
    isLoading,
    hasReport: !!parsed,
  };
}
