import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Shield, Users, UserPlus, Loader2, LogOut, Trash2, FileUp, Eye,
  MoreHorizontal, CheckCircle, XCircle, ShieldCheck, ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const AdminDashboard = () => {
  const { user, profile, signOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [selectedPatient, setSelectedPatient] = useState("");
  const [confirmAction, setConfirmAction] = useState<{ type: string; id: string; name: string; extra?: any } | null>(null);

  // Fetch all profiles with roles
  const { data: allUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-all-users"],
    queryFn: async () => {
      const { data: roles, error: rolesErr } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (rolesErr) throw rolesErr;

      const userIds = [...new Set(roles?.map((r) => r.user_id) || [])];
      if (!userIds.length) return { doctors: [], patients: [], allWithRoles: [] };

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, phone")
        .in("user_id", userIds);

      const withRoles = userIds.map((uid) => ({
        user_id: uid,
        roles: roles?.filter((r) => r.user_id === uid).map((r) => r.role) || [],
        profile: profiles?.find((p) => p.user_id === uid) || null,
      }));

      return {
        doctors: withRoles.filter((u) => u.roles.includes("nutritionist")),
        patients: withRoles.filter((u) => u.roles.includes("client")),
        allWithRoles: withRoles,
      };
    },
    enabled: !!user,
  });

  // Fetch all assignments
  const { data: assignments, isLoading: assignLoading } = useQuery({
    queryKey: ["admin-assignments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("nutritionist_clients").select("*");
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch all reports
  const { data: allReports, isLoading: reportsLoading } = useQuery({
    queryKey: ["admin-all-reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_reports")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data?.length) return [];

      const clientIds = [...new Set(data.map((r) => r.client_id))];
      const doctorIds = [...new Set(data.map((r) => r.nutritionist_id))];
      const allIds = [...new Set([...clientIds, ...doctorIds])];

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", allIds);

      return data.map((r) => ({
        ...r,
        client_name: profiles?.find((p) => p.user_id === r.client_id)?.full_name || "Unknown",
        doctor_name: profiles?.find((p) => p.user_id === r.nutritionist_id)?.full_name || "Unknown",
      }));
    },
    enabled: !!user,
  });

  // Assign doctor mutation
  const assignMutation = useMutation({
    mutationFn: async ({ doctorId, patientId }: { doctorId: string; patientId: string }) => {
      const { error } = await supabase.from("nutritionist_clients").insert({
        nutritionist_id: doctorId,
        client_id: patientId,
        status: "active",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-assignments"] });
      toast({ title: "Assigned!", description: "Doctor has been assigned to the patient." });
      setSelectedDoctor("");
      setSelectedPatient("");
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Remove assignment mutation
  const removeMutation = useMutation({
    mutationFn: async (assignmentId: string) => {
      const { error } = await supabase.from("nutritionist_clients").delete().eq("id", assignmentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-assignments"] });
      toast({ title: "Removed", description: "Assignment removed." });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Delete report mutation
  const deleteReportMutation = useMutation({
    mutationFn: async (reportId: string) => {
      const { error } = await supabase.from("patient_reports").delete().eq("id", reportId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-reports"] });
      toast({ title: "Report deleted" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Toggle report status
  const toggleReportMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("patient_reports").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-reports"] });
      toast({ title: "Report status updated" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Add role mutation
  const addRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "client" | "nutritionist" }) => {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-users"] });
      toast({ title: "Role added" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  // Remove role mutation
  const removeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "client" | "nutritionist" }) => {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-all-users"] });
      toast({ title: "Role removed" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const doctors = allUsers?.doctors || [];
  const patients = allUsers?.patients || [];
  const allWithRoles = allUsers?.allWithRoles || [];

  const getDoctorName = (id: string) =>
    doctors.find((d) => d.user_id === id)?.profile?.full_name || "Unknown";
  const getPatientName = (id: string) =>
    patients.find((p) => p.user_id === id)?.profile?.full_name || "Unknown";

  const alreadyAssigned = assignments?.some(
    (a: any) => a.nutritionist_id === selectedDoctor && a.client_id === selectedPatient
  );

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    const { type, id, extra } = confirmAction;
    if (type === "delete-assignment") removeMutation.mutate(id);
    if (type === "delete-report") deleteReportMutation.mutate(id);
    if (type === "remove-role") removeRoleMutation.mutate({ userId: id, role: extra as "admin" | "client" | "nutritionist" });
    setConfirmAction(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
              <Shield className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">Admin Panel</h1>
              <p className="text-xs text-muted-foreground">Manage assignments, reports & roles</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="text-destructive">
            <LogOut className="w-4 h-4 mr-2" /> Sign Out
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="surface-glow">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Doctors</p>
                <p className="text-2xl font-semibold font-mono-data">{doctors.length}</p>
              </div>
              <Users className="w-8 h-8 text-primary/30" />
            </CardContent>
          </Card>
          <Card className="surface-glow">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Patients</p>
                <p className="text-2xl font-semibold font-mono-data">{patients.length}</p>
              </div>
              <Users className="w-8 h-8 text-primary/30" />
            </CardContent>
          </Card>
          <Card className="surface-glow">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Assignments</p>
                <p className="text-2xl font-semibold font-mono-data">{assignments?.length || 0}</p>
              </div>
              <UserPlus className="w-8 h-8 text-primary/30" />
            </CardContent>
          </Card>
          <Card className="surface-glow">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Reports</p>
                <p className="text-2xl font-semibold font-mono-data">{allReports?.length || 0}</p>
              </div>
              <FileUp className="w-8 h-8 text-primary/30" />
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="assignments" className="space-y-4">
          <TabsList>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="users">Users & Roles</TabsTrigger>
          </TabsList>

          {/* === Assignments Tab === */}
          <TabsContent value="assignments" className="space-y-6">
            {/* Assign Doctor */}
            <Card className="surface-glow">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <UserPlus className="w-4 h-4" /> Assign Doctor to Patient
                </CardTitle>
                <CardDescription>Select a doctor and a patient to create an assignment</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row gap-3">
                  <select
                    className="flex-1 h-9 rounded-md border border-border bg-background px-3 text-sm"
                    value={selectedDoctor}
                    onChange={(e) => setSelectedDoctor(e.target.value)}
                  >
                    <option value="">Select Doctor...</option>
                    {doctors.map((d) => (
                      <option key={d.user_id} value={d.user_id}>
                        Dr. {d.profile?.full_name || "Unknown"}
                      </option>
                    ))}
                  </select>
                  <select
                    className="flex-1 h-9 rounded-md border border-border bg-background px-3 text-sm"
                    value={selectedPatient}
                    onChange={(e) => setSelectedPatient(e.target.value)}
                  >
                    <option value="">Select Patient...</option>
                    {patients.map((p) => (
                      <option key={p.user_id} value={p.user_id}>
                        {p.profile?.full_name || "Unknown"}
                      </option>
                    ))}
                  </select>
                  <Button
                    disabled={!selectedDoctor || !selectedPatient || alreadyAssigned || assignMutation.isPending}
                    onClick={() => assignMutation.mutate({ doctorId: selectedDoctor, patientId: selectedPatient })}
                  >
                    {assignMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Assign"}
                  </Button>
                </div>
                {alreadyAssigned && selectedDoctor && selectedPatient && (
                  <p className="text-xs text-destructive mt-2">This assignment already exists.</p>
                )}
              </CardContent>
            </Card>

            {/* Current Assignments */}
            <Card className="surface-glow">
              <CardHeader>
                <CardTitle className="text-base">Current Assignments</CardTitle>
              </CardHeader>
              <CardContent>
                {assignLoading || usersLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : !assignments?.length ? (
                  <p className="text-center text-sm text-muted-foreground py-8">No assignments yet</p>
                ) : (
                  <div className="space-y-2">
                    {assignments.map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div>
                            <p className="text-sm font-medium text-foreground">{getPatientName(a.client_id)}</p>
                            <p className="text-xs text-muted-foreground">Patient</p>
                          </div>
                          <span className="text-xs text-muted-foreground">→</span>
                          <div>
                            <p className="text-sm font-medium text-foreground">Dr. {getDoctorName(a.nutritionist_id)}</p>
                            <p className="text-xs text-muted-foreground">Doctor</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={a.status === "active" ? "default" : "secondary"} className="text-xs">
                            {a.status}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            onClick={() => setConfirmAction({ type: "delete-assignment", id: a.id, name: `${getPatientName(a.client_id)} → Dr. ${getDoctorName(a.nutritionist_id)}` })}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* === Reports Tab === */}
          <TabsContent value="reports" className="space-y-6">
            <Card className="surface-glow">
              <CardHeader>
                <CardTitle className="text-base">All Reports</CardTitle>
                <CardDescription>Manage all patient reports across doctors</CardDescription>
              </CardHeader>
              <CardContent>
                {reportsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : !allReports?.length ? (
                  <div className="text-center py-12">
                    <FileUp className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">No reports yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allReports.map((report: any) => (
                      <div key={report.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center">
                            <FileUp className="w-4 h-4 text-accent" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{report.file_name}</p>
                            <p className="text-xs text-muted-foreground">
                              Patient: {report.client_name} • Doctor: Dr. {report.doctor_name} • {new Date(report.created_at).toLocaleDateString()}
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
                                onClick={() => toggleReportMutation.mutate({
                                  id: report.id,
                                  status: report.status === "active" ? "inactive" : "active",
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
                                onClick={() => setConfirmAction({ type: "delete-report", id: report.id, name: report.file_name })}
                              >
                                <Trash2 className="w-4 h-4 mr-2" /> Delete Report
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* === Users & Roles Tab === */}
          <TabsContent value="users" className="space-y-6">
            <Card className="surface-glow">
              <CardHeader>
                <CardTitle className="text-base">All Users & Roles</CardTitle>
                <CardDescription>Promote users to nutritionist or admin, or remove roles</CardDescription>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : !allWithRoles.length ? (
                  <p className="text-center text-sm text-muted-foreground py-8">No users found</p>
                ) : (
                  <div className="space-y-2">
                    {allWithRoles.map((u) => (
                      <div key={u.user_id} className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                            {u.profile?.full_name?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "??"}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">{u.profile?.full_name || "Unknown"}</p>
                            <div className="flex items-center gap-1 mt-0.5">
                              {u.roles.map((role) => (
                                <Badge key={role} variant={role === "admin" ? "destructive" : role === "nutritionist" ? "default" : "secondary"} className="text-[10px] px-1.5 py-0">
                                  {role}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {!u.roles.includes("nutritionist") && (
                              <DropdownMenuItem onClick={() => addRoleMutation.mutate({ userId: u.user_id, role: "nutritionist" })}>
                                <ShieldCheck className="w-4 h-4 mr-2" /> Promote to Nutritionist
                              </DropdownMenuItem>
                            )}
                            {!u.roles.includes("admin") && (
                              <DropdownMenuItem onClick={() => addRoleMutation.mutate({ userId: u.user_id, role: "admin" })}>
                                <Shield className="w-4 h-4 mr-2" /> Promote to Admin
                              </DropdownMenuItem>
                            )}
                            {u.roles.includes("nutritionist") && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setConfirmAction({ type: "remove-role", id: u.user_id, name: u.profile?.full_name || "Unknown", extra: "nutritionist" })}
                                >
                                  <ShieldAlert className="w-4 h-4 mr-2" /> Remove Nutritionist Role
                                </DropdownMenuItem>
                              </>
                            )}
                            {u.roles.includes("admin") && u.user_id !== user?.id && (
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setConfirmAction({ type: "remove-role", id: u.user_id, name: u.profile?.full_name || "Unknown", extra: "admin" })}
                              >
                                <ShieldAlert className="w-4 h-4 mr-2" /> Remove Admin Role
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Confirm Action Dialog */}
      <AlertDialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Action</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "delete-assignment" && `Remove assignment "${confirmAction.name}"?`}
              {confirmAction?.type === "delete-report" && `Delete report "${confirmAction.name}"? This cannot be undone.`}
              {confirmAction?.type === "remove-role" && `Remove ${confirmAction.extra} role from "${confirmAction.name}"?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleConfirmAction}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminDashboard;
