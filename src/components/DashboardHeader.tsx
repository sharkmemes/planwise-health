import { Bell, Search, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTodayLog } from "@/hooks/useTodayLog";
import type { ParsedReport } from "@/hooks/useClientReport";

interface DashboardHeaderProps {
  parsedData?: ParsedReport | null;
  reportCreatedAt?: string | null;
}

const DashboardHeader = ({ parsedData, reportCreatedAt }: DashboardHeaderProps) => {
  const { profile, signOut } = useAuth();
  const { todayLog } = useTodayLog();

  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  // Time-based greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // Compute plan day number
  let planInfo = "";
  if (reportCreatedAt) {
    const start = new Date(reportCreatedAt);
    const now = new Date();
    const dayNum = Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86400000) + 1);
    planInfo = `Day ${dayNum} of your plan`;
  }

  const caloriesConsumed = todayLog?.calories_consumed || 0;
  const calorieTarget = parsedData?.calorie_target;

  const subtitle = [
    planInfo,
    calorieTarget ? `${caloriesConsumed.toLocaleString()} / ${calorieTarget.toLocaleString()} kcal today` : "",
  ].filter(Boolean).join(" • ") || "Track your nutrition and wellness";

  return (
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {greeting}, {firstName}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        <button className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center hover:bg-muted transition-colors">
          <Search className="w-4 h-4 text-muted-foreground" />
        </button>
        <button className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center hover:bg-muted transition-colors relative">
          <Bell className="w-4 h-4 text-muted-foreground" />
        </button>
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
          {initials}
        </div>
        <button
          onClick={signOut}
          className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center hover:bg-destructive/10 transition-colors"
          title="Sign out"
        >
          <LogOut className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
};

export default DashboardHeader;
