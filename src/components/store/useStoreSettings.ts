import { useQuery } from "@tanstack/react-query";
import { getStoreSettings } from "@/lib/store.functions";

export const storeSettingsQuery = { queryKey: ["store-settings"], queryFn: () => getStoreSettings(), staleTime: 60_000 };

export function useStoreSettings() {
  return useQuery(storeSettingsQuery).data ?? null;
}

export const infoPages = {
  sobre: { title: "Sobre a ALTMan", field: "about" },
  "trocas-e-devolucoes": { title: "Trocas e devoluções", field: "exchange_policy" },
  privacidade: { title: "Política de privacidade", field: "privacy_policy" },
} as const;
export type InfoPage = keyof typeof infoPages;

export const whatsappLink = (phone: string, text?: string) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
