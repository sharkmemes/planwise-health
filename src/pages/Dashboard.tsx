import { useState } from "react";
import AppSidebar from "@/components/AppSidebar";
import DashboardHeader from "@/components/DashboardHeader";
import StatusBar from "@/components/StatusBar";
import MealTimeline from "@/components/MealTimeline";
import UnifiedChatPanel from "@/components/UnifiedChatPanel";
import HealthTips from "@/components/HealthTips";
import WeeklyOverview from "@/components/WeeklyOverview";
import SmartReminders from "@/components/SmartReminders";
import AppointmentBooking from "@/components/AppointmentBooking";
import NotificationBell from "@/components/NotificationBell";
import ClientReports from "@/components/ClientReports";
import ProgressPage from "@/pages/ProgressPage";
import { useClientReport } from "@/hooks/useClientReport";
import { useAssignedDoctor } from "@/hooks/useAssignedDoctor";
import { Loader2 } from "lucide-react";

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const { report, parsed, todayPlan, isLoading } = useClientReport();
  const { doctor } = useAssignedDoctor();

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6">
          {/* Header with notification bell */}
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <DashboardHeader parsedData={parsed} reportCreatedAt={report?.created_at} />
            </div>
            <NotificationBell />
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && (
                <>
                  <StatusBar parsedData={parsed} />

                  <div className="mt-4 sm:mt-6">
                    <HealthTips recommendations={parsed?.recommendations} />
                  </div>

                  <div className="mt-4 sm:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
                    <div className="lg:col-span-8">
                      <MealTimeline todayPlan={todayPlan} />
                    </div>

                    <div className="lg:col-span-4 space-y-4">
                      <SmartReminders parsedData={parsed} />
                      <WeeklyOverview parsedData={parsed} />
                      <UnifiedChatPanel
                        parsedData={parsed}
                        doctorId={doctor?.id}
                        doctorName={doctor?.name || undefined}
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === "progress" && <ProgressPage />}

              {activeTab === "meals" && <MealTimeline todayPlan={todayPlan} />}

              {activeTab === "chat" && (
                <div className="max-w-2xl mx-auto h-[calc(100vh-160px)] sm:h-[calc(100vh-120px)]">
                  <UnifiedChatPanel
                    parsedData={parsed}
                    doctorId={doctor?.id}
                    doctorName={doctor?.name || undefined}
                  />
                </div>
              )}

              {activeTab === "appointments" && (
                <div className="max-w-2xl mx-auto">
                  <AppointmentBooking
                    nutritionistId={doctor?.id || undefined}
                    nutritionistName={doctor?.name || undefined}
                  />
                </div>
              )}

              {activeTab === "reports" && (
                <div className="max-w-3xl mx-auto">
                  <ClientReports />
                </div>
              )}

              {activeTab === "settings" && (
                <div className="bg-card rounded-xl surface-glow p-8 sm:p-16 text-center">
                  <p className="text-sm text-muted-foreground">Settings coming soon</p>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
