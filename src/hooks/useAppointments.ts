import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface Appointment {
  id: string;
  client_id: string;
  nutritionist_id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  client_profile?: { full_name: string | null } | null;
  nutritionist_profile?: { full_name: string | null } | null;
}

export function useAppointments() {
  const { user, hasRole } = useAuth();
  const queryClient = useQueryClient();

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ["appointments", user?.id],
    queryFn: async () => {
      const isNutritionist = hasRole("nutritionist");
      const col = isNutritionist ? "nutritionist_id" : "client_id";
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq(col, user!.id)
        .order("scheduled_at", { ascending: true });
      if (error) throw error;

      if (!data?.length) return [];

      const userIds = [
        ...new Set(data.flatMap((a) => [a.client_id, a.nutritionist_id])),
      ];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds);

      return data.map((a) => ({
        ...a,
        client_profile: profiles?.find((p) => p.user_id === a.client_id) || null,
        nutritionist_profile: profiles?.find((p) => p.user_id === a.nutritionist_id) || null,
      })) as Appointment[];
    },
    enabled: !!user,
  });

  const bookAppointment = useMutation({
    mutationFn: async (appt: {
      nutritionist_id: string;
      scheduled_at: string;
      duration_minutes?: number;
      notes?: string;
    }) => {
      const { error } = await supabase.from("appointments").insert({
        client_id: user!.id,
        ...appt,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["appointments"] }),
  });

  const updateAppointment = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status?: string; notes?: string }) => {
      const updates: any = {};
      if (status) updates.status = status;
      if (notes !== undefined) updates.notes = notes;
      const { error } = await supabase.from("appointments").update(updates).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["appointments"] }),
  });

  return { appointments, isLoading, bookAppointment, updateAppointment };
}
