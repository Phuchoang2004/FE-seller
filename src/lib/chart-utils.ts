import type { RevenueTrendPoint } from "./api/statistics";

export function formatTrendChartDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
  });
}

export function toTrendChartData(points: RevenueTrendPoint[]) {
  return points.map((point) => ({
    date: formatTrendChartDate(point.date),
    revenue: point.revenue,
    orders: point.orders,
  }));
}
