import { useQuery } from "@tanstack/react-query";
import { getSellerDashboard } from "../lib/api/statistics";

export function useSellerDashboard(trendDays = 30) {
  return useQuery({
    queryKey: ["seller-dashboard", trendDays],
    queryFn: () => getSellerDashboard(trendDays),
    staleTime: 5 * 60 * 1000,
    refetchOnMount: "always",
  });
}
