import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useAssignedDoctor() {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["assigned-doctor", user?.id],
    queryFn: async () => {
      const { data: rel, error } = await supabase
        .from("nutritionist_clients")
        .select("nutritionist_id")
        .eq("client_id", user!.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!rel) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .eq("user_id", rel.nutritionist_id)
        .maybeSingle();

      return { id: rel.nutritionist_id, name: profile?.full_name || "Your Nutritionist" };
    },
    enabled: !!user,
  });

  return { doctor: data, isLoading };
}
