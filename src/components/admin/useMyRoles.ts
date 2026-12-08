import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useMyRoles(userId: string) {
  const q = useQuery({
    queryKey: ["my-roles", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
      if (error) throw error;
      return data.map((r) => r.role);
    },
  });
  const roles = q.data ?? [];
  return {
    isLoading: q.isLoading,
    isAdmin: roles.includes("admin"),
    isStaff: roles.some((r) => r === "admin" || r === "employee"),
  };
}
