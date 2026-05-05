import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  DollarSign, Package, ShoppingCart, TrendingUp,
  TrendingDown, Loader2, AlertCircle, AlertTriangle,
  BarChart2, ArrowUpRight, ArrowDownRight, FlaskConical,
} from "lucide-react";
import { isMockEnabled, setMockEnabled, buildMockSellerDashboard } from "../../../lib/mock-data";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "../../ui/card";
import { Badge } from "../../ui/badge";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import { getSellerDashboard } from "../../../lib/api/statistics";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtCurrency = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(2)}M ₫`
    : n >= 1_000
    ? `${(n / 1_000).toFixed(1)}K ₫`
    : `${n.toLocaleString()} ₫`;

const fmtCurrencyShort = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
    ? `${(n / 1_000).toFixed(0)}K`
    : `${n}`;

const PERIOD_OPTIONS = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
];

const ORDER_STATUS_COLORS = {
  Pending: "#f59e0b",
  Processing: "#3b82f6",
  Shipped: "#a855f7",
  Delivered: "#10b981",
  Cancelled: "#ef4444",
};

// ── Sub-components ────────────────────────────────────────────────────────────

function PeriodSelector({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
      {PERIOD_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-3 py-1.5 text-sm rounded-md font-medium transition-colors ${
            value === opt.value
              ? "bg-background shadow-sm text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  growth,
  iconColor = "text-muted-foreground",
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  growth?: number | null;
  iconColor?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`size-4 ${iconColor}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {growth !== undefined && growth !== null && (
          <p
            className={`text-xs flex items-center gap-0.5 mt-1 ${
              growth >= 0 ? "text-green-600" : "text-red-500"
            }`}
          >
            {growth >= 0 ? (
              <ArrowUpRight className="size-3" />
            ) : (
              <ArrowDownRight className="size-3" />
            )}
            {Math.abs(growth).toFixed(1)}% vs previous period
          </p>
        )}
        {growth === null && (
          <p className="text-xs text-muted-foreground mt-1">No prior data</p>
        )}
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function StatisticsPage() {
  const [trendDays, setTrendDays] = useState(30);
  const [useMock, setUseMock] = useState<boolean>(() => isMockEnabled());

  const { data, isLoading, isError } = useQuery({
    queryKey: ["seller-statistics", trendDays, useMock],
    queryFn: () =>
      useMock
        ? Promise.resolve(buildMockSellerDashboard(trendDays))
        : getSellerDashboard(trendDays),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <AlertCircle className="size-10 text-destructive" />
        <p className="text-muted-foreground">Failed to load statistics data.</p>
      </div>
    );
  }

  const { revenue, orders, products, topProducts, revenueTrend } = data;

  const trendChartData = revenueTrend.map((p) => ({
    date: new Date(p.date).toLocaleDateString("en", {
      month: "short",
      day: "numeric",
    }),
    revenue: p.revenue,
    orders: p.orders,
  }));

  const orderStatusData = [
    { name: "Pending", value: orders.pending, color: ORDER_STATUS_COLORS.Pending },
    { name: "Processing", value: orders.processing, color: ORDER_STATUS_COLORS.Processing },
    { name: "Shipped", value: orders.shipped, color: ORDER_STATUS_COLORS.Shipped },
    { name: "Delivered", value: orders.delivered, color: ORDER_STATUS_COLORS.Delivered },
    { name: "Cancelled", value: orders.cancelled, color: ORDER_STATUS_COLORS.Cancelled },
  ].filter((s) => s.value > 0);

  const fulfillmentRate =
    orders.total > 0
      ? (((orders.delivered + orders.shipped) / orders.total) * 100).toFixed(1)
      : "0.0";

  const cancellationRate =
    orders.total > 0
      ? ((orders.cancelled / orders.total) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Statistics</h2>
          <p className="text-muted-foreground">
            Detailed analytics for your store over the last {trendDays} days.
            {useMock && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                <FlaskConical className="size-3" /> Mock data
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const next = !useMock;
              setUseMock(next);
              setMockEnabled(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
              useMock
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
            title="Toggle mock data for testing the statistics UI"
          >
            <FlaskConical className="size-4" />
            {useMock ? "Mock: ON" : "Mock: OFF"}
          </button>
          <PeriodSelector value={trendDays} onChange={setTrendDays} />
        </div>
      </div>

      {/* ── KPI Cards ───────────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={fmtCurrency(revenue.total)}
          icon={DollarSign}
          growth={revenue.growthPercent}
          subtitle={`Prev: ${fmtCurrency(revenue.previousPeriod)}`}
          iconColor="text-emerald-500"
        />
        <StatCard
          title="Total Orders"
          value={orders.total.toLocaleString()}
          icon={ShoppingCart}
          subtitle={`Delivered: ${orders.delivered} · Pending: ${orders.pending}`}
          iconColor="text-blue-500"
        />
        <StatCard
          title="Avg. Order Value"
          value={fmtCurrency(revenue.averageOrderValue)}
          icon={TrendingUp}
          subtitle={`Fulfillment rate: ${fulfillmentRate}%`}
          iconColor="text-violet-500"
        />
        <StatCard
          title="Active Products"
          value={products.active.toLocaleString()}
          icon={Package}
          subtitle={`Total: ${products.total} · Out of stock: ${products.outOfStock}`}
          iconColor="text-orange-500"
        />
      </div>

      {/* ── Revenue + Orders Charts ──────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>
              Daily revenue over the last {trendDays} days
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trendChartData}>
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={fmtCurrencyShort}
                  width={52}
                />
                <Tooltip
                  formatter={(v: number) => [fmtCurrency(v), "Revenue"]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3b82f6"
                  fill="url(#revenueGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Volume</CardTitle>
            <CardDescription>
              Daily orders over the last {trendDays} days
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip formatter={(v: number) => [v, "Orders"]} />
                <Bar dataKey="orders" fill="#10b981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Order Status + Top Products ──────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-5">
        {/* Order Status Breakdown */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Order Status</CardTitle>
            <CardDescription>Distribution of your orders by status</CardDescription>
          </CardHeader>
          <CardContent>
            {orders.total === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No orders yet.
              </p>
            ) : (
              <div className="space-y-4">
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={orderStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {orderStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => [v, "Orders"]} />
                  </PieChart>
                </ResponsiveContainer>

                <div className="space-y-2">
                  {[
                    { label: "Pending", count: orders.pending, color: "bg-yellow-500" },
                    { label: "Processing", count: orders.processing, color: "bg-blue-500" },
                    { label: "Shipped", count: orders.shipped, color: "bg-purple-500" },
                    { label: "Delivered", count: orders.delivered, color: "bg-green-500" },
                    { label: "Cancelled", count: orders.cancelled, color: "bg-red-500" },
                  ].map(({ label, count, color }) => {
                    const pct =
                      orders.total > 0
                        ? ((count / orders.total) * 100).toFixed(0)
                        : "0";
                    return (
                      <div key={label} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className={`size-2.5 rounded-full ${color}`} />
                          <span className="text-muted-foreground">{label}</span>
                        </div>
                        <span className="font-medium">
                          {count}
                          <span className="text-muted-foreground font-normal ml-1">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t flex justify-between text-xs text-muted-foreground">
                  <span>Fulfillment rate</span>
                  <span className="font-semibold text-green-600">{fulfillmentRate}%</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Cancellation rate</span>
                  <span
                    className={`font-semibold ${
                      parseFloat(cancellationRate) > 10 ? "text-red-500" : "text-foreground"
                    }`}
                  >
                    {cancellationRate}%
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Products */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Top Products</CardTitle>
            <CardDescription>
              Best performers by revenue (last {trendDays} days)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No sales data yet.
              </p>
            ) : (
              <div className="space-y-1">
                {topProducts.map((product, i) => {
                  const maxRevenue = topProducts[0]?.revenue ?? 1;
                  const barWidth = ((product.revenue / maxRevenue) * 100).toFixed(0);
                  return (
                    <div key={product.productId} className="py-2 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-muted-foreground w-5 shrink-0 text-right">
                          {i + 1}
                        </span>
                        {product.thumbnailUrl ? (
                          <img
                            src={product.thumbnailUrl}
                            alt={product.productName}
                            className="size-9 rounded object-cover shrink-0 border"
                          />
                        ) : (
                          <div className="size-9 rounded bg-muted shrink-0 flex items-center justify-center">
                            <Package className="size-4 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate leading-tight">
                            {product.productName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {product.unitsSold} units sold
                          </p>
                          <div className="mt-1.5 h-1 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </div>
                        <span className="text-sm font-semibold shrink-0 text-right min-w-[70px]">
                          {fmtCurrency(product.revenue)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Revenue vs Orders Comparison ─────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue & Orders Combined</CardTitle>
          <CardDescription>
            Overlay of daily revenue and order count over the last {trendDays} days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={trendChartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis
                yAxisId="revenue"
                orientation="left"
                tick={{ fontSize: 11 }}
                tickFormatter={fmtCurrencyShort}
                width={55}
              />
              <YAxis
                yAxisId="orders"
                orientation="right"
                tick={{ fontSize: 11 }}
                allowDecimals={false}
                width={36}
              />
              <Tooltip
                formatter={(value: number, name: string) =>
                  name === "revenue"
                    ? [fmtCurrency(value), "Revenue"]
                    : [value, "Orders"]
                }
              />
              <Legend
                formatter={(value) => (value === "revenue" ? "Revenue" : "Orders")}
              />
              <Bar
                yAxisId="revenue"
                dataKey="revenue"
                fill="#3b82f6"
                fillOpacity={0.8}
                radius={[3, 3, 0, 0]}
              />
              <Bar
                yAxisId="orders"
                dataKey="orders"
                fill="#10b981"
                fillOpacity={0.8}
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* ── Inventory Health ──────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart2 className="size-4" />
            Inventory Health
          </CardTitle>
          <CardDescription>
            Current product stock status across your catalogue
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-4 gap-6">
            {[
              {
                label: "Total Products",
                count: products.total,
                sublabel: "In catalogue",
                className: "text-foreground",
              },
              {
                label: "Active",
                count: products.active,
                sublabel: "Listed & selling",
                className: "text-green-600",
              },
              {
                label: "Low Stock",
                count: products.lowStock,
                sublabel: "Below reorder point",
                className: "text-yellow-600",
              },
              {
                label: "Out of Stock",
                count: products.outOfStock,
                sublabel: "Zero quantity",
                className: "text-red-500",
              },
            ].map(({ label, count, sublabel, className }) => (
              <div key={label} className="text-center">
                <p className={`text-3xl font-bold ${className}`}>{count}</p>
                <p className="text-sm font-medium mt-1">{label}</p>
                <p className="text-xs text-muted-foreground">{sublabel}</p>
              </div>
            ))}
          </div>

          {(products.lowStock > 0 || products.outOfStock > 0) && (
            <div className="mt-4 pt-4 border-t flex flex-wrap gap-2 items-center">
              <AlertTriangle className="size-4 text-yellow-500" />
              <span className="text-sm text-muted-foreground">Action needed:</span>
              {products.outOfStock > 0 && (
                <Badge variant="destructive">{products.outOfStock} Out of Stock</Badge>
              )}
              {products.lowStock > 0 && (
                <Badge className="bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30">
                  {products.lowStock} Low Stock
                </Badge>
              )}
              <span className="text-xs text-muted-foreground ml-auto">
                Go to Inventory to restock
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
