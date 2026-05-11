import { api, type ApiResponse } from "./client";

// ── Types matching backend SellerDashboardDto ─────────────────────────────────

export type RevenueTrendPoint = {
  date: string;        // ISO date string
  revenue: number;
  orders: number;
};

export type TopProduct = {
  productId: number;
  productName: string;
  sku: string;
  unitsSold: number;
  revenue: number;
  thumbnailUrl?: string | null;
};

export type SellerDashboard = {
  revenue: {
    total: number;
    previousPeriod: number;
    growthPercent: number | null;
    averageOrderValue: number;
  };
  orders: {
    total: number;
    pending: number;
    processing: number;
    shipped: number;
    delivered: number;
    cancelled: number;
  };
  products: {
    total: number;
    active: number;
    outOfStock: number;
    lowStock: number;
  };
  topProducts: TopProduct[];
  revenueTrend: RevenueTrendPoint[];
};

// ── Helper ─────────────────────────────────────────────────────────────────────

const unwrap = <T>(res: { data: ApiResponse<T> }): T => {
  const d = res.data?.data;
  if (d === undefined || d === null) throw new Error(res.data?.message ?? "No data");
  return d;
};

// ── API call ──────────────────────────────────────────────────────────────────

export const getSellerDashboard = async (trendDays = 30): Promise<SellerDashboard> => {
  const res = await api.get<ApiResponse<SellerDashboard>>("/statistics/seller", {
    params: { trendDays },
  });
  return unwrap(res);
};
