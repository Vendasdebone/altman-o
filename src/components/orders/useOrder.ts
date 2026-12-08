import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["order", id],
    refetchInterval: (query) => query.state.data?.status === "pending_payment" ? 15_000 : false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(id, product_name, color_name, unit_price, quantity), order_events(id, status, note, created_at)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (data) data.order_events.sort((a, b) => a.created_at.localeCompare(b.created_at));
      return data;
    },
  });
}
