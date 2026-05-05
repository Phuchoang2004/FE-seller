// Mock data toggle for the seller statistics page so the dashboard can be
// demoed/tested without depending on real DB data.
import type { SellerDashboard } from "./api/statistics";

const STORAGE_KEY = "seller:useMockStats";

export const isMockEnabled = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

export const setMockEnabled = (on: boolean): void => {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore quota errors
  }
};

// Generate a deterministic-ish trend with some shape (gentle upward drift + noise).
const buildTrend = (days: number) => {
  const points: { date: string; revenue: number; orders: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const base = 800_000 + (days - i) * 25_000;
    const noise = Math.sin(i * 0.6) * 250_000 + (i % 5) * 60_000;
    const revenue = Math.max(150_000, Math.round(base + noise));
    const orders = Math.max(2, Math.round(revenue / 220_000));
    points.push({ date: d.toISOString(), revenue, orders });
  }
  return points;
};

export const buildMockSellerDashboard = (trendDays: number): SellerDashboard => {
  const trend = buildTrend(trendDays);
  const totalRevenue = trend.reduce((s, p) => s + p.revenue, 0);
  const totalOrders = trend.reduce((s, p) => s + p.orders, 0);
  const previous = Math.round(totalRevenue * 0.84);
  return {
    revenue: {
      total: totalRevenue,
      previousPeriod: previous,
      growthPercent: previous > 0 ? Math.round(((totalRevenue - previous) / previous) * 1000) / 10 : null,
      averageOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
    },
    orders: {
      total: totalOrders,
      pending: Math.round(totalOrders * 0.08),
      processing: Math.round(totalOrders * 0.12),
      shipped: Math.round(totalOrders * 0.18),
      delivered: Math.round(totalOrders * 0.55),
      cancelled: Math.round(totalOrders * 0.07),
    },
    products: {
      total: 48,
      active: 41,
      outOfStock: 3,
      lowStock: 7,
    },
    topProducts: [
      { productId: 1, productName: "Premium Cotton T-Shirt",   sku: "CLOTH-101-DEFAULT", unitsSold: 142, revenue: 17_040_000, thumbnailUrl: null },
      { productId: 2, productName: "Slim Fit Denim Jeans",     sku: "JEAN-202-SLIM",     unitsSold: 98,  revenue: 23_520_000, thumbnailUrl: null },
      { productId: 3, productName: "Leather Crossbody Bag",    sku: "BAG-303-BROWN",     unitsSold: 64,  revenue: 19_200_000, thumbnailUrl: null },
      { productId: 4, productName: "Running Sneakers Pro",     sku: "SHOE-404-WHITE",    unitsSold: 51,  revenue: 25_500_000, thumbnailUrl: null },
      { productId: 5, productName: "Wool Blend Winter Coat",   sku: "COAT-505-BLACK",    unitsSold: 38,  revenue: 22_800_000, thumbnailUrl: null },
    ],
    revenueTrend: trend,
  };
};
