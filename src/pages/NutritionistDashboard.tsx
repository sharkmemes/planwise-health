import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Leaf, ChevronLeft, Users, FileUp, BarChart3, MessageSquare, Settings,
  Upload, Search, MoreHorizontal, Eye, TrendingUp, TrendingDown,
  Loader2, LogOut, Trash2, Edit, UserMinus, CheckCircle, XCircle,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import ClientDetailView from "@/components/ClientDetailView";
import NotificationBell from "@/components/NotificationBell";
import AppointmentBooking from "@/components/AppointmentBooking";
import DoctorChatList from "@/components/DoctorChatList";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import ClientDetailView from "@/components/ClientDetailView";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const sideNav = [
  { icon: Users, label: "Patients", id: "patients" },
  { icon: FileUp, label: "Reports", id: "reports" },
  { icon: MessageSquare, label: "Messages", id: "messages" },
  { icon: CalendarDays, label: "Appointments", id: "appointments" },
  { icon: BarChart3, label: "Analytics", id: "analytics" },
  { icon: Settings, label: "Settings", id: "settings" },
];

const NutritionistDashboard = () => {
  const { user, profile, signOut } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("patients");
  const [collapsed, setCollapsed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<{ id: string; name: string } | null>(null);
  const [uploadClientId, setUploadClientId] = useState<string>("");
  const [confirmDelete, setConfirmDelete] = useState<{ type: "patient" | "report"; id: string; name: string } | null>(null);
  const queryClient = useQueryClient();

  // Delete report mutation
  const deleteReportMutation = useMutation({
    mutationFn: async (reportId: string) => {
      const { error } = await supabase.from("patient_reports").delete().eq("id", reportId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-reports"] });
      queryClient.invalidateQueries({ queryKey: ["all-assignments"] });
      toast({ title: "Report deleted", description: "The report has been removed." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Toggle report status mutation
  const toggleReportStatusMutation = useMutation({
    mutationFn: async ({ reportId, newStatus }: { reportId: string; newStatus: string }) => {
      const { error } = await supabase.from("patient_reports").update({ status: newStatus }).eq("id", reportId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient-reports"] });
      toast({ title: "Status updated" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Remove patient assignment mutation
  const removePatientMutation = useMutation({
    mutationFn: async (clientId: string) => {
      // Remove assignment
      const { error } = await supabase.from("nutritionist_clients").delete()
        .eq("client_id", clientId).eq("nutritionist_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-assignments"] });
      toast({ title: "Patient removed", description: "Patient assignment removed." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Fetch patients from assignments AND reports (so doctors see patients even without admin assignment)
  const { data: allAssignments, isLoading: clientsLoading } = useQuery({
    queryKey: ["all-assignments", user?.id],
    queryFn: async () => {
      const { data: rels, error: relsError } = await supabase
        .from("nutritionist_clients")
        .select("*");
      if (relsError) throw relsError;

      const { data: clientRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "client");
      if (rolesError) throw rolesError;

      const clientIds = [...new Set((clientRoles || []).map((r: any) => r.user_id))];
      if (!clientIds.length) return [];

      const assignedClientIds = new Set((rels || []).map((r: any) => r.client_id));
      const combined = [
        ...(rels || []),
        ...clientIds
          .filter((clientId) => !assignedClientIds.has(clientId))
          .map((clientId) => ({
            id: `client-${clientId}`,
            client_id: clientId,
            nutritionist_id: null,
            status: "unassigned",
            created_at: new Date().toISOString(),
          })),
      ];

      const doctorIds = [...new Set((rels || []).map((r: any) => r.nutritionist_id).filter(Boolean))];
      const allUserIds = [...new Set([...clientIds, ...doctorIds])];

      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, full_name, avatar_url, phone")
        .in("user_id", allUserIds);
      if (profilesError) throw profilesError;

      return combined.map((r: any) => ({
        ...r,
        profiles: profiles?.find((p: any) => p.user_id === r.client_id) || null,
        doctor_profile: profiles?.find((p: any) => p.user_id === r.nutritionist_id) || null,
      }));
    },
    enabled: !!user,
  });

  // Derived: my patients vs all
  const myClients = allAssignments?.filter((a: any) => a.nutritionist_id === user?.id) || [];
  const clients = allAssignments || [];

  // Fetch reports
  const { data: reports, isLoading: reportsLoading, refetch: refetchReports } = useQuery({
    queryKey: ["patient-reports", user?.id],
    queryFn: async () => {
      const { data: reps, error } = await supabase
        .from("patient_reports")
        .select("*")
        .eq("nutritionist_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!reps?.length) return [];

      const clientIds = [...new Set(reps.map((r: any) => r.client_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", clientIds);

      return reps.map((r: any) => ({
        ...r,
        profiles: profiles?.find((p: any) => p.user_id === r.client_id) || null,
      }));
    },
    enabled: !!user,
  });

  // Fetch all client daily logs for analytics
  const clientIds = clients?.map((c: any) => c.client_id) || [];
  const { data: clientLogs } = useQuery({
    queryKey: ["client-logs", user?.id, clientIds.join(",")],
    queryFn: async () => {
      if (!clientIds.length) return [];
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .in("user_id", clientIds)
        .gte("log_date", new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0])
        .order("log_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user && clientIds.length > 0,
  });

  const analytics = useMemo(() => {
    const logs = clientLogs || [];
    const totalLogs = logs.length;
    if (totalLogs === 0) return { adherence: 0, calorieAdherence: 0, exerciseRate: 0, waterRate: 0 };
    const withCalories = logs.filter((l: any) => l.calories_consumed && l.calories_consumed > 0).length;
    const calorieAdherence = Math.round((withCalories / totalLogs) * 100);
    const withExercise = logs.filter((l: any) => l.exercise_minutes && l.exercise_minutes > 0).length;
    const exerciseRate = Math.round((withExercise / totalLogs) * 100);
    const withWater = logs.filter((l: any) => l.water_glasses && l.water_glasses > 0).length;
    const waterRate = Math.round((withWater / totalLogs) * 100);
    const adherence = Math.round((calorieAdherence + exerciseRate + waterRate) / 3);
    return { adherence, calorieAdherence, exerciseRate, waterRate };
  }, [clientLogs]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, clientId?: string) => {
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

    // Create report record - must have a patient selected
    const targetClientId = clientId || uploadClientId;
    if (!targetClientId) {
      toast({ title: "No patient selected", description: "Please select a patient before uploading.", variant: "destructive" });
      setUploading(false);
      return;
    }
    const { error: insertError } = await supabase.from("patient_reports").insert({
      nutritionist_id: user.id,
      client_id: targetClientId,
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
    refetchReports();

    // Trigger AI parsing
    const { data: insertedReport } = await supabase
      .from("patient_reports")
      .select("id")
      .eq("nutritionist_id", user.id)
      .eq("file_name", file.name)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (insertedReport) {
      const { data: parseResult, error: parseError } = await supabase.functions.invoke("parse-report", {
        body: { report_id: insertedReport.id },
      });

      if (parseError) {
        toast({ title: "Parsing failed", description: "Could not extract data from the PDF.", variant: "destructive" });
      } else {
        toast({ title: "Report parsed!", description: "Meal plans and nutrition data extracted successfully." });
      }
      refetchReports();
    }

    setUploading(false);
  };

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "DR";

  // Deduplicate patients (a patient may have multiple doctor assignments)
  const uniquePatients = clients?.reduce((acc: any[], c: any) => {
    const existing = acc.find((a: any) => a.client_id === c.client_id);
    if (!existing) {
      acc.push({ ...c, doctors: [c.doctor_profile] });
    } else {
      existing.doctors.push(c.doctor_profile);
    }
    return acc;
  }, []) || [];

  const filteredClients = uniquePatients.filter((c: any) =>
    c.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 240 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        className="h-screen sticky top-0 flex flex-col bg-card surface-glow z-20"
      >
        <div className="flex items-center gap-3 px-5 h-16 border-b border-border">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
            <Leaf className="w-4 h-4 text-primary-foreground" />
          </div>
          {!collapsed && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="font-semibold text-foreground tracking-tight text-sm">
              NutriCare Pro
            </motion.span>
          )}
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1">
          {sideNav.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200",
                activeTab === item.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="px-3 pb-4 space-y-1">
          <button onClick={signOut} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-colors">
            <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
          <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-secondary transition-colors">
            <ChevronLeft className={cn("w-[18px] h-[18px] transition-transform duration-200", collapsed && "rotate-180")} />
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                Welcome, Dr. {profile?.full_name?.split(" ").pop() || "Nutritionist"}
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                {myClients.length} assigned to you • {uniquePatients.length} total patients • {reports?.filter((r: any) => r.status === "pending").length || 0} pending reports
              </p>
            </div>
            <div className="flex items-center gap-3">
              <NotificationBell />
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                {initials}
              </div>
            </div>
          </div>

          {/* Patients Tab */}
          {activeTab === "patients" && selectedClient && (
            <ClientDetailView
              clientId={selectedClient.id}
              clientName={selectedClient.name}
              onBack={() => setSelectedClient(null)}
            />
          )}

          {activeTab === "patients" && !selectedClient && (
            <div className="space-y-6">
              {/* Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="surface-glow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Total Patients</p>
                        <p className="text-2xl font-semibold font-mono-data">{clients?.length || 0}</p>
                      </div>
                      <Users className="w-8 h-8 text-primary/30" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="surface-glow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Active Reports</p>
                        <p className="text-2xl font-semibold font-mono-data">{reports?.filter((r: any) => r.status === "active").length || 0}</p>
                      </div>
                      <FileUp className="w-8 h-8 text-primary/30" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="surface-glow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Avg. Adherence</p>
                        <p className="text-2xl font-semibold font-mono-data">{analytics.adherence}%</p>
                      </div>
                      <TrendingUp className="w-8 h-8 text-primary/30" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Patient List */}
              <Card className="surface-glow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Patient List</CardTitle>
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search patients..."
                        className="pl-9 h-9"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {clientsLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : !filteredClients?.length ? (
                    <div className="text-center py-12">
                      <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                      <p className="text-muted-foreground text-sm">No patients yet</p>
                      <p className="text-muted-foreground/60 text-xs mt-1">Patients will appear here once assigned</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredClients.map((client: any) => {
                        const isMyPatient = client.doctors?.some((d: any) => d?.user_id === user?.id);
                        const doctorNames = client.doctors?.filter(Boolean).map((d: any) => `Dr. ${d.full_name?.split(" ").pop() || "?"}`).join(", ") || "Unassigned";
                        return (
                          <div key={client.client_id} className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                                {client.profiles?.full_name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "??"}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-foreground">{client.profiles?.full_name || "Unknown"}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <p className="text-xs text-muted-foreground">{client.profiles?.phone || "No phone"}</p>
                                  <Badge variant={isMyPatient ? "default" : "outline"} className="text-[10px] px-1.5 py-0">
                                    {isMyPatient ? "Your patient" : doctorNames}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={client.status === "active" ? "default" : "secondary"} className="text-xs">
                                {client.status}
                              </Badge>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {isMyPatient ? (
                                    <DropdownMenuItem onClick={() => setSelectedClient({ id: client.client_id, name: client.profiles?.full_name || "Unknown" })}>
                                      <Eye className="w-4 h-4 mr-2" /> View Details
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem disabled>
                                      <Eye className="w-4 h-4 mr-2" /> View Details (not assigned)
                                    </DropdownMenuItem>
                                  )}
                                  {isMyPatient && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onClick={() => setConfirmDelete({ type: "patient", id: client.client_id, name: client.profiles?.full_name || "Unknown" })}
                                      >
                                        <UserMinus className="w-4 h-4 mr-2" /> Remove Patient
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Reports Tab */}
          {activeTab === "reports" && (
            <div className="space-y-6">
              {/* Patient selector + Upload */}
              <Card className="surface-glow border-dashed">
                <CardContent className="p-8 space-y-4">
                  <div className="max-w-xs mx-auto">
                    <label className="text-sm font-medium text-foreground mb-1.5 block">Select Patient</label>
                    <select
                      className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm"
                      value={uploadClientId}
                      onChange={(e) => setUploadClientId(e.target.value)}
                    >
                      <option value="">Choose a patient...</option>
                      {myClients.map((c: any) => (
                        <option key={c.client_id} value={c.client_id}>
                          {c.profiles?.full_name || "Unknown"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className={cn("flex flex-col items-center justify-center cursor-pointer", !uploadClientId && "opacity-50 pointer-events-none")}>
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                      {uploading ? (
                        <Loader2 className="w-7 h-7 animate-spin text-primary" />
                      ) : (
                        <Upload className="w-7 h-7 text-primary" />
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">
                      {uploading ? "Uploading..." : "Upload Patient Report"}
                    </p>
                    <p className="text-xs text-muted-foreground">PDF files only • Select a patient first</p>
                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e)}
                      disabled={uploading || !uploadClientId}
                    />
                  </label>
                </CardContent>
              </Card>

              {/* Reports List */}
              <Card className="surface-glow">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Uploaded Reports</CardTitle>
                  <CardDescription>Track the status of patient diet plans</CardDescription>
                </CardHeader>
                <CardContent>
                  {reportsLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : !reports?.length ? (
                    <div className="text-center py-12">
                      <FileUp className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                      <p className="text-muted-foreground text-sm">No reports uploaded yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {reports.map((report: any) => {
                        const parsed = report.parsed_data as any;
                        return (
                          <div key={report.id} className="p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
                                  <FileUp className="w-4 h-4 text-accent" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">{report.file_name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {report.profiles?.full_name || "Unassigned"} • {new Date(report.created_at).toLocaleDateString()}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={report.status === "active" ? "default" : report.status === "pending" ? "secondary" : "outline"}
                                  className="text-xs"
                                >
                                  {report.status}
                                </Badge>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                      <MoreHorizontal className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onClick={() => toggleReportStatusMutation.mutate({
                                        reportId: report.id,
                                        newStatus: report.status === "active" ? "inactive" : "active",
                                      })}
                                    >
                                      {report.status === "active" ? (
                                        <><XCircle className="w-4 h-4 mr-2" /> Set Inactive</>
                                      ) : (
                                        <><CheckCircle className="w-4 h-4 mr-2" /> Set Active</>
                                      )}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onClick={() => setConfirmDelete({ type: "report", id: report.id, name: report.file_name })}
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" /> Delete Report
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                            {parsed && (
                              <div className="mt-3 ml-12 grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {parsed.calorie_target && (
                                  <div className="rounded-md bg-primary/5 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Calories</p>
                                    <p className="text-sm font-semibold font-mono-data text-primary">{parsed.calorie_target} kcal</p>
                                  </div>
                                )}
                                {parsed.macros?.protein_g && (
                                  <div className="rounded-md bg-primary/5 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Protein</p>
                                    <p className="text-sm font-semibold font-mono-data text-primary">{parsed.macros.protein_g}g</p>
                                  </div>
                                )}
                                {parsed.macros?.carbs_g && (
                                  <div className="rounded-md bg-primary/5 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Carbs</p>
                                    <p className="text-sm font-semibold font-mono-data text-primary">{parsed.macros.carbs_g}g</p>
                                  </div>
                                )}
                                {parsed.macros?.fat_g && (
                                  <div className="rounded-md bg-primary/5 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Fat</p>
                                    <p className="text-sm font-semibold font-mono-data text-primary">{parsed.macros.fat_g}g</p>
                                  </div>
                                )}
                                {parsed.meal_plan?.length > 0 && (
                                  <div className="col-span-full rounded-md bg-secondary/50 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Meal Plan</p>
                                    <p className="text-xs text-foreground">{parsed.meal_plan.length} days extracted • {parsed.meal_plan.reduce((acc: number, d: any) => acc + (d.meals?.length || 0), 0)} meals total</p>
                                  </div>
                                )}
                                {parsed.recommendations?.length > 0 && (
                                  <div className="col-span-full rounded-md bg-secondary/50 p-2">
                                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Recommendations</p>
                                    <p className="text-xs text-foreground">{parsed.recommendations.slice(0, 3).join(" • ")}{parsed.recommendations.length > 3 ? ` +${parsed.recommendations.length - 3} more` : ""}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Analytics Tab */}
          {activeTab === "analytics" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="surface-glow">
                  <CardHeader>
                    <CardTitle className="text-base">Patient Progress Overview</CardTitle>
                    <CardDescription>Average metrics across all patients</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { label: "Overall Adherence", value: `${analytics.adherence}%`, trend: analytics.adherence >= 50 ? "up" : "down" },
                      { label: "Calorie Tracking", value: `${analytics.calorieAdherence}%`, trend: analytics.calorieAdherence >= 50 ? "up" : "down" },
                      { label: "Exercise Completion", value: `${analytics.exerciseRate}%`, trend: analytics.exerciseRate >= 50 ? "up" : "down" },
                      { label: "Water Intake", value: `${analytics.waterRate}%`, trend: analytics.waterRate >= 50 ? "up" : "down" },
                    ].map((metric) => (
                      <div key={metric.label} className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{metric.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium font-mono-data">{metric.value}</span>
                          {metric.trend === "up" ? (
                            <TrendingUp className="w-3.5 h-3.5 text-primary" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5 text-destructive" />
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
                <Card className="surface-glow">
                  <CardHeader>
                    <CardTitle className="text-base">Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <Button variant="outline" className="w-full justify-start gap-2">
                      <FileUp className="w-4 h-4" /> Upload New Report
                    </Button>
                    <Button variant="outline" className="w-full justify-start gap-2">
                      <MessageSquare className="w-4 h-4" /> Send Bulk Reminder
                    </Button>
                    <Button variant="outline" className="w-full justify-start gap-2">
                      <BarChart3 className="w-4 h-4" /> Generate Weekly Report
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* Placeholder tabs */}
          {activeTab === "messages" && (
            <DoctorChatList clients={uniquePatients} />
          )}

          {activeTab === "appointments" && (
            <AppointmentBooking />
          )}

          {activeTab === "settings" && (
            <Card className="surface-glow">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <p className="text-muted-foreground text-sm">Settings coming soon</p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Confirm Delete Dialog */}
      <AlertDialog open={!!confirmDelete} onOpenChange={() => setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDelete?.type === "patient" ? "Remove Patient" : "Delete Report"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.type === "patient"
                ? `Are you sure you want to remove "${confirmDelete?.name}" from your patient list? This only removes the assignment.`
                : `Are you sure you want to delete "${confirmDelete?.name}"? This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete?.type === "patient") {
                  removePatientMutation.mutate(confirmDelete.id);
                } else if (confirmDelete?.type === "report") {
                  deleteReportMutation.mutate(confirmDelete.id);
                }
                setConfirmDelete(null);
              }}
            >
              {confirmDelete?.type === "patient" ? "Remove" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default NutritionistDashboard;
