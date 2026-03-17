import { useState } from "react";
import AppSidebar from "@/components/AppSidebar";
import DashboardHeader from "@/components/DashboardHeader";
import StatusBar from "@/components/StatusBar";
import MealTimeline from "@/components/MealTimeline";
import AIChatPanel from "@/components/AIChatPanel";
import HealthTips from "@/components/HealthTips";
import WeeklyOverview from "@/components/WeeklyOverview";
import { useClientReport } from "@/hooks/useClientReport";
import { Loader2 } from "lucide-react";

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const { parsed, todayPlan, isLoading, hasReport } = useClientReport();

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
          <DashboardHeader />

          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <StatusBar parsedData={parsed} />

              <div className="mt-6">
                <HealthTips recommendations={parsed?.recommendations} />
              </div>

              <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8">
                  <MealTimeline todayPlan={todayPlan} />
                </div>

                <div className="lg:col-span-4 space-y-4">
                  <WeeklyOverview />
                  <AIChatPanel parsedData={parsed} />
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
