import { api, type ApiResponse } from "./client";

export type RevenueTrendPoint = {
  date: string;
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

const unwrapData = <T>(response: ApiResponse<T> | Record<string, unknown>): T => {
  const body = response as Record<string, unknown>;
  const payload = body?.data ?? body?.Data;
  if (payload === undefined || payload === null) {
    throw new Error(
      (body?.message as string | undefined) ??
        (body?.Message as string | undefined) ??
        "No data returned",
    );
  }
  return payload as T;
};

const toNumber = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const pick = (obj: Record<string, unknown>, ...keys: string[]): unknown => {
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
};

const mapRevenueTrendPoint = (point: Record<string, unknown>): RevenueTrendPoint => {
  const dateRaw = pick(point, "date", "Date");
  return {
    date: typeof dateRaw === "string" ? dateRaw : String(dateRaw ?? ""),
    revenue: toNumber(pick(point, "revenue", "Revenue")),
    orders: toNumber(pick(point, "orders", "Orders")),
  };
};

const mapTopProduct = (product: Record<string, unknown>): TopProduct => ({
  productId: toNumber(pick(product, "productId", "ProductId")),
  productName: String(pick(product, "productName", "ProductName") ?? ""),
  sku: String(pick(product, "sku", "Sku") ?? ""),
  unitsSold: toNumber(pick(product, "unitsSold", "UnitsSold")),
  revenue: toNumber(pick(product, "revenue", "Revenue")),
  thumbnailUrl: (pick(product, "thumbnailUrl", "ThumbnailUrl") as string | null | undefined) ?? null,
});

export const mapSellerDashboard = (raw: Record<string, unknown>): SellerDashboard => {
  const revenue = (pick(raw, "revenue", "Revenue") ?? {}) as Record<string, unknown>;
  const orders = (pick(raw, "orders", "Orders") ?? {}) as Record<string, unknown>;
  const products = (pick(raw, "products", "Products") ?? {}) as Record<string, unknown>;
  const topProductsRaw = pick(raw, "topProducts", "TopProducts");
  const trendRaw = pick(raw, "revenueTrend", "RevenueTrend");
  const growthRaw = pick(revenue, "growthPercent", "GrowthPercent");

  return {
    revenue: {
      total: toNumber(pick(revenue, "total", "Total")),
      previousPeriod: toNumber(pick(revenue, "previousPeriod", "PreviousPeriod")),
      growthPercent:
        growthRaw === null || growthRaw === undefined ? null : toNumber(growthRaw),
      averageOrderValue: toNumber(pick(revenue, "averageOrderValue", "AverageOrderValue")),
    },
    orders: {
      total: toNumber(pick(orders, "total", "Total")),
      pending: toNumber(pick(orders, "pending", "Pending")),
      processing: toNumber(pick(orders, "processing", "Processing")),
      shipped: toNumber(pick(orders, "shipped", "Shipped")),
      delivered: toNumber(pick(orders, "delivered", "Delivered")),
      cancelled: toNumber(pick(orders, "cancelled", "Cancelled")),
    },
    products: {
      total: toNumber(pick(products, "total", "Total")),
      active: toNumber(pick(products, "active", "Active")),
      outOfStock: toNumber(pick(products, "outOfStock", "OutOfStock")),
      lowStock: toNumber(pick(products, "lowStock", "LowStock")),
    },
    topProducts: Array.isArray(topProductsRaw)
      ? topProductsRaw.map((item) => mapTopProduct(item as Record<string, unknown>))
      : [],
    revenueTrend: Array.isArray(trendRaw)
      ? trendRaw.map((item) => mapRevenueTrendPoint(item as Record<string, unknown>))
      : [],
  };
};

export const getSellerDashboard = async (trendDays = 30): Promise<SellerDashboard> => {
  const res = await api.get<ApiResponse<Record<string, unknown>>>("/statistics/seller", {
    params: { trendDays },
  });
  return mapSellerDashboard(unwrapData(res.data) as Record<string, unknown>);
};
