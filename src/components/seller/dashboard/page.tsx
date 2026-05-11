import { useQuery } from "@tanstack/react-query";
import {
  DollarSign, Package, ShoppingCart, TrendingUp, AlertTriangle,
  TrendingDown, Loader2, AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import { Badge } from "../../ui/badge";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { getSellerDashboard } from "../../../lib/api/statistics";

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtCurrency = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M ₫`
    : n >= 1_000
    ? `${(n / 1_000).toFixed(1)}K ₫`
    : `${n.toLocaleString()} ₫`;

function GrowthBadge({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-xs text-muted-foreground">No prior data</span>;
  const positive = pct >= 0;
  return (
    <span className={`text-xs flex items-center gap-0.5 ${positive ? "text-green-600" : "text-red-500"}`}>
      {positive ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {Math.abs(pct).toFixed(1)}% vs previous period
    </span>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SellerDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["seller-dashboard"],
    queryFn: () => getSellerDashboard(30),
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
        <p className="text-muted-foreground">Failed to load dashboard data.</p>
      </div>
    );
  }

  const { revenue, orders, products, topProducts, revenueTrend } = data;

  const trendChartData = revenueTrend.map((p) => ({
    date: new Date(p.date).toLocaleDateString("en", { month: "short", day: "numeric" }),
    revenue: p.revenue,
    orders: p.orders,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">Welcome back! Here's your store overview (last 30 days).</p>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Revenue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtCurrency(revenue.total)}</div>
            <GrowthBadge pct={revenue.growthPercent} />
            <p className="text-xs text-muted-foreground mt-1">
              Prev period: {fmtCurrency(revenue.previousPeriod)}
            </p>
          </CardContent>
        </Card>

        {/* Orders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ShoppingCart className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{orders.total.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Pending: {orders.pending} · Delivered: {orders.delivered}
            </p>
            {orders.cancelled > 0 && (
              <p className="text-xs text-red-500 mt-0.5">Cancelled: {orders.cancelled}</p>
            )}
          </CardContent>
        </Card>

        {/* Products */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Products</CardTitle>
            <Package className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{products.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Active: {products.active}</p>
            {products.lowStock > 0 && (
              <p className="text-xs text-yellow-600 mt-0.5 flex items-center gap-1">
                <AlertTriangle className="size-3" />
                {products.lowStock} low stock
              </p>
            )}
            {products.outOfStock > 0 && (
              <p className="text-xs text-red-500 mt-0.5">{products.outOfStock} out of stock</p>
            )}
          </CardContent>
        </Card>

        {/* AOV */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg. Order Value</CardTitle>
            <TrendingUp className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmtCurrency(revenue.averageOrderValue)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Processing: {orders.processing} · Shipped: {orders.shipped}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ── Charts ────────────────────────────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>Daily revenue over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(0)}M` : `${(v / 1_000).toFixed(0)}K`}
                />
                <Tooltip formatter={(v: number) => [fmtCurrency(v), "Revenue"]} />
                <Area
                  type="monotone" dataKey="revenue"
                  stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.15} strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Volume</CardTitle>
            <CardDescription>Daily orders over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip formatter={(v: number) => [v, "Orders"]} />
                <Bar dataKey="orders" fill="#10b981" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Bottom row ────────────────────────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle>Top Products</CardTitle>
            <CardDescription>Best performing by revenue (last 30 days)</CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No sales data yet.</p>
            ) : (
              <div className="space-y-3">
                {topProducts.slice(0, 8).map((product, i) => (
                  <div key={product.productId} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-5 text-right shrink-0">{i + 1}</span>
                    {product.thumbnailUrl && (
                      <img
                        src={product.thumbnailUrl}
                        alt={product.productName}
                        className="size-8 rounded object-cover shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{product.productName}</p>
                      <p className="text-xs text-muted-foreground">{product.unitsSold} units sold</p>
                    </div>
                    <span className="text-sm font-semibold text-primary shrink-0">{fmtCurrency(product.revenue)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Order Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Order Status Breakdown</CardTitle>
            <CardDescription>Current distribution of all your orders</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "Pending / Confirmed", count: orders.pending, color: "bg-yellow-500" },
                { label: "Processing", count: orders.processing, color: "bg-blue-500" },
                { label: "Shipped", count: orders.shipped, color: "bg-purple-500" },
                { label: "Delivered", count: orders.delivered, color: "bg-green-500" },
                { label: "Cancelled / Failed", count: orders.cancelled, color: "bg-red-500" },
              ].map(({ label, count, color }) => {
                const pct = orders.total > 0 ? (count / orders.total) * 100 : 0;
                return (
                  <div key={label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{label}</span>
                      <span className="text-muted-foreground">
                        {count} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Inventory Alerts ───────────────────────────────────────────────── */}
      {(products.outOfStock + products.lowStock) > 0 && (
        <Card className="border-yellow-500/30 bg-yellow-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
              <AlertTriangle className="size-5" />
              Inventory Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {products.outOfStock > 0 && (
              <Badge variant="destructive">{products.outOfStock} Out of Stock</Badge>
            )}
            {products.lowStock > 0 && (
              <Badge className="bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-500/30">
                {products.lowStock} Low Stock
              </Badge>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export { SellerDashboard as DashboardPage };
