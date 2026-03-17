import { useState } from "react";
import AppSidebar from "@/components/AppSidebar";
import DashboardHeader from "@/components/DashboardHeader";
import StatusBar from "@/components/StatusBar";
import MealTimeline from "@/components/MealTimeline";
import AIChatPanel from "@/components/AIChatPanel";
import HealthTips from "@/components/HealthTips";
import WeeklyOverview from "@/components/WeeklyOverview";

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
          <DashboardHeader />
          <StatusBar />

          <div className="mt-6">
            <HealthTips />
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Timeline */}
            <div className="lg:col-span-8">
              <MealTimeline />
            </div>

            {/* Right column */}
            <div className="lg:col-span-4 space-y-4">
              <WeeklyOverview />
              <AIChatPanel />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
