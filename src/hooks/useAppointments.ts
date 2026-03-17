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
  const { user, hasRole, profile } = useAuth();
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

  const sendNotification = async (
    event: "booked" | "confirmed" | "rejected",
    appt: { id?: string; client_id: string; nutritionist_id: string; scheduled_at: string },
    clientName?: string | null,
    nutritionistName?: string | null,
  ) => {
    try {
      await supabase.functions.invoke("appointment-notify", {
        body: {
          appointment_id: appt.id || "unknown",
          event,
          client_id: appt.client_id,
          nutritionist_id: appt.nutritionist_id,
          scheduled_at: appt.scheduled_at,
          client_name: clientName || profile?.full_name || "A patient",
          nutritionist_name: nutritionistName || "your nutritionist",
        },
      });
    } catch (err) {
      console.error("Notification send failed:", err);
    }
  };

  const bookAppointment = useMutation({
    mutationFn: async (appt: {
      nutritionist_id: string;
      scheduled_at: string;
      duration_minutes?: number;
      notes?: string;
    }) => {
      const { data, error } = await supabase.from("appointments").insert({
        client_id: user!.id,
        ...appt,
      }).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      // Send notification
      sendNotification("booked", {
        id: data.id,
        client_id: data.client_id,
        nutritionist_id: data.nutritionist_id,
        scheduled_at: data.scheduled_at,
      });
    },
  });

  const updateAppointment = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status?: string; notes?: string }) => {
      const updates: Record<string, string> = {};
      if (status) updates.status = status;
      if (notes !== undefined) updates.notes = notes;
      const { data, error } = await supabase
        .from("appointments")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return { ...data, newStatus: status };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      // Send notification for confirm/reject
      const event = data.newStatus === "confirmed" ? "confirmed" : data.newStatus === "rejected" ? "rejected" : null;
      if (event) {
        // Look up names from cached appointments
        const cached = appointments.find((a) => a.id === data.id);
        sendNotification(event, {
          id: data.id,
          client_id: data.client_id,
          nutritionist_id: data.nutritionist_id,
          scheduled_at: data.scheduled_at,
        }, cached?.client_profile?.full_name, cached?.nutritionist_profile?.full_name);
      }
    },
  });

  return { appointments, isLoading, bookAppointment, updateAppointment };
}
