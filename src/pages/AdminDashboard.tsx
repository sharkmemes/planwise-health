import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Shield, Users, UserPlus, Loader2, LogOut, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

const AdminDashboard = () => {
  const { user, profile, signOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [selectedPatient, setSelectedPatient] = useState("");

  // Fetch all profiles with roles
  const { data: allUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-all-users"],
    queryFn: async () => {
      const { data: roles, error: rolesErr } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (rolesErr) throw rolesErr;

      const userIds = [...new Set(roles?.map((r) => r.user_id) || [])];
      if (!userIds.length) return { doctors: [], patients: [] };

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
      };
    },
    enabled: !!user,
  });

  // Fetch all assignments
  const { data: assignments, isLoading: assignLoading } = useQuery({
    queryKey: ["admin-assignments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nutritionist_clients")
        .select("*");
      if (error) throw error;
      return data || [];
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
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  // Remove assignment mutation
  const removeMutation = useMutation({
    mutationFn: async (assignmentId: string) => {
      const { error } = await supabase
        .from("nutritionist_clients")
        .delete()
        .eq("id", assignmentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-assignments"] });
      toast({ title: "Removed", description: "Assignment removed." });
    },
    onError: (err: any) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const doctors = allUsers?.doctors || [];
  const patients = allUsers?.patients || [];

  const getDoctorName = (id: string) =>
    doctors.find((d) => d.user_id === id)?.profile?.full_name || "Unknown";
  const getPatientName = (id: string) =>
    patients.find((p) => p.user_id === id)?.profile?.full_name || "Unknown";

  // Check if assignment already exists
  const alreadyAssigned = assignments?.some(
    (a: any) => a.nutritionist_id === selectedDoctor && a.client_id === selectedPatient
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
              <Shield className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">Admin Panel</h1>
              <p className="text-xs text-muted-foreground">Manage doctor-patient assignments</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut} className="text-destructive">
            <LogOut className="w-4 h-4 mr-2" /> Sign Out
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        </div>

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
                        onClick={() => removeMutation.mutate(a.id)}
                        disabled={removeMutation.isPending}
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
      </main>
    </div>
  );
};

export default AdminDashboard;
