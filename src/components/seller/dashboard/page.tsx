import { useNavigate } from "react-router-dom";
import {
  DollarSign, Package, ShoppingCart, TrendingUp,
  TrendingDown, Loader2, AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { getUploadUrl } from "../../../lib/api/client";
import { useSellerDashboard } from "../../../hooks/useSellerDashboard";
import { toTrendChartData } from "../../../lib/chart-utils";
import { InventoryAlertBanner } from "../../shared/components/inventory-alert-banner";

// ── Helpers ───────────────────────────────────────────────────────────────────

// Show full amounts with thousands separators — no M/K abbreviations.
const fmtCurrency = (n: number) => `${Math.round(n).toLocaleString("vi-VN")} ₫`;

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
  const navigate = useNavigate();
  const { data, isLoading, isError } = useSellerDashboard(30);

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

  const trendChartData = toTrendChartData(revenueTrend);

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
            <div className="text-2xl font-bold tabular-nums">{products.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Active: {products.active}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Low stock: {products.lowStock} · Out of stock: {products.outOfStock}
            </p>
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
                  tickFormatter={(v) => Math.round(v).toLocaleString("vi-VN")}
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
              <div className="rounded-lg border bg-muted/50 px-4 py-8 text-center">
                <Package className="size-7 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm font-medium">No sales data yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Top performers will show here once products sell.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {topProducts.slice(0, 5).map((product, i) => (
                  <div key={product.productId} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-5 text-right shrink-0">{i + 1}</span>
                    {product.thumbnailUrl && (
                      <img
                        src={getUploadUrl(product.thumbnailUrl)}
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
            <CardDescription>Order status breakdown for the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {orders.total === 0 ? (
              <div className="rounded-lg border bg-muted/50 px-4 py-6 text-center">
                <ShoppingCart className="size-7 mx-auto mb-2 text-muted-foreground/40" />
                <p className="text-sm font-medium">No orders yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Status breakdown will appear once you receive orders.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {[
                  { label: "Pending / Confirmed", count: orders.pending, color: "bg-yellow-500" },
                  { label: "Processing", count: orders.processing, color: "bg-blue-500" },
                  { label: "Shipped", count: orders.shipped, color: "bg-purple-500" },
                  { label: "Delivered", count: orders.delivered, color: "bg-green-500" },
                  { label: "Cancelled / Failed", count: orders.cancelled, color: "bg-red-500" },
                ].map(({ label, count, color }) => {
                  const pct = (count / orders.total) * 100;
                  return (
                    <div key={label}>
                      <div className="grid grid-cols-[1fr_auto] gap-x-3 text-sm mb-1">
                        <span>{label}</span>
                        <span className="text-muted-foreground tabular-nums">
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
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Inventory Status ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Inventory Status</CardTitle>
          <CardDescription>Stock health across your product catalogue</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">Total products</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{products.total}</p>
            </div>
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">Active &amp; listed</p>
              <p className="text-2xl font-bold tabular-nums mt-1 text-green-600 dark:text-green-400">
                {products.active}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs text-yellow-600 dark:text-yellow-400">Low stock</p>
              <p className="text-2xl font-bold tabular-nums mt-1 text-yellow-600 dark:text-yellow-400">
                {products.lowStock}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs text-red-500">Out of stock</p>
              <p className="text-2xl font-bold tabular-nums mt-1 text-red-500">{products.outOfStock}</p>
            </div>
          </div>

          {(products.outOfStock > 0 || products.lowStock > 0) && (
            <div className="mt-4 space-y-3">
              {products.outOfStock > 0 && (
                <InventoryAlertBanner
                  variant="out_of_stock"
                  count={products.outOfStock}
                  footer={
                    <button
                      type="button"
                      onClick={() => navigate("/inventory")}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Go to Inventory to restock
                    </button>
                  }
                />
              )}
              {products.lowStock > 0 && (
                <InventoryAlertBanner
                  variant="low_stock"
                  count={products.lowStock}
                  footer={
                    <button
                      type="button"
                      onClick={() => navigate("/inventory")}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Go to Inventory to restock
                    </button>
                  }
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export { SellerDashboard as DashboardPage };
