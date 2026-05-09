import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, Loader2, AlertCircle, Search, Filter, CheckCircle2, Truck, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Badge } from "../../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../ui/dialog";
import { Separator } from "../../ui/separator";
import { Eye } from "lucide-react";
import { toast } from "sonner";
import {
  getSellerOrders,
  getSellerOrder,
  updateSellerOrderStatus,
  type OrderSummaryDto,
  type OrderDto,
  type SellerStatus,
} from "../../../lib/api/orders";

const RESERVED_VARIANT_KEYS = new Set([
  "sellerSku", "SellerSku", "sellerSKU",
  "parentSku", "ParentSku", "parentProductId",
  "sku", "Sku",
]);

function formatVariantDescription(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const pairs = Object.entries(parsed)
      .filter(([k, v]) => !RESERVED_VARIANT_KEYS.has(k) && typeof v !== "object")
      .filter(([k, v]) => k.trim().length > 0 || (v != null && String(v).length > 0))
      .map(([k, v]) => {
        const val = v == null ? "" : String(v);
        if (k && val) return `${k}: ${val}`;
        return k || val;
      });
    return pairs.length > 0 ? pairs.join(" · ") : null;
  } catch {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "{}" || trimmed === "null") return null;
    return trimmed;
  }
}

// 4-state model: created → confirmed → delivered, with cancelled as alt terminal.
// No delivery system yet, so sellers can also jump created → delivered directly.
// (legacy `processing` / `shipped` rows still allow moving forward, just in case)
const ALLOWED_NEXT: Record<string, SellerStatus[]> = {
  created:    ["confirmed", "delivered", "cancelled"],
  confirmed:  ["delivered", "cancelled"],
  processing: ["delivered", "cancelled"],
  shipped:    ["delivered", "cancelled"],
  delivered:  [],
  cancelled:  [],
};

const STATUS_LABELS: Record<SellerStatus, { label: string; icon: typeof CheckCircle2; variant: "default" | "outline" | "destructive" }> = {
  confirmed: { label: "Confirm",        icon: CheckCircle2, variant: "outline" },
  delivered: { label: "Mark Delivered", icon: Truck,        variant: "default" },
  cancelled: { label: "Cancel Order",   icon: XCircle,      variant: "destructive" },
};

function StatusActions({
  orderId,
  currentStatus,
  onDone,
}: {
  orderId: number;
  currentStatus: string;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const allowed = ALLOWED_NEXT[currentStatus] ?? [];

  const mutation = useMutation({
    mutationFn: ({ status }: { status: SellerStatus }) => updateSellerOrderStatus(orderId, status),
    onSuccess: (_data, vars) => {
      toast.success(`Order marked as ${vars.status}`);
      qc.invalidateQueries({ queryKey: ["seller-orders"] });
      qc.invalidateQueries({ queryKey: ["seller-order", orderId] });
      onDone?.();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? "Failed to update order status");
    },
  });

  if (allowed.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {allowed.map((s) => {
        const cfg = STATUS_LABELS[s];
        const Icon = cfg.icon;
        return (
          <Button
            key={s}
            size="sm"
            variant={cfg.variant}
            disabled={mutation.isPending}
            onClick={() => {
              if (s === "cancelled" && !window.confirm("Cancel this order? This cannot be undone.")) return;
              mutation.mutate({ status: s });
            }}
          >
            {mutation.isPending && mutation.variables?.status === s
              ? <Loader2 className="size-3.5 mr-1 animate-spin" />
              : <Icon className="size-3.5 mr-1" />}
            {cfg.label}
          </Button>
        );
      })}
    </div>
  );
}

const fmtVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Math.round(n));

const STATUS_COLORS: Record<string, string> = {
  created: "bg-gray-500/10 text-gray-700 dark:text-gray-400",
  confirmed: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  processing: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  shipped: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
  delivered: "bg-green-500/10 text-green-700 dark:text-green-400",
  cancelled: "bg-red-500/10 text-red-700 dark:text-red-400",
};

function OrderDetailDialog({ orderId }: { orderId: number }) {
  const { data: order, isLoading } = useQuery<OrderDto>({
    queryKey: ["seller-order", orderId],
    queryFn: () => getSellerOrder(orderId),
  });

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader><DialogTitle>Order Details</DialogTitle></DialogHeader>
      {isLoading ? (
        <div className="py-8 text-center"><Loader2 className="size-6 animate-spin mx-auto text-muted-foreground" /></div>
      ) : order ? (
        <div className="space-y-4">
          <div className="space-y-3 text-sm">
            <div className="min-w-0">
              <p className="text-muted-foreground">Order Number</p>
              <p className="font-mono font-medium break-all">{order.orderNumber}</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div><p className="text-muted-foreground">Date</p><p>{new Date(order.createdAt).toLocaleDateString()}</p></div>
              <div><p className="text-muted-foreground">Status</p><Badge className={STATUS_COLORS[order.status] ?? ""}>{order.status}</Badge></div>
              <div><p className="text-muted-foreground">Total</p><p className="font-medium">{fmtVND(order.totalAmount)}</p></div>
            </div>
          </div>
          <Separator />
          <div className="space-y-3">
            <p className="text-sm font-medium">Items</p>
            {order.items.map((item) => {
              const variantLabel = formatVariantDescription(item.variantDescription);
              return (
                <div key={item.orderItemId} className="flex justify-between text-sm">
                  <div>
                    <p>{item.productName}</p>
                    {variantLabel && <p className="text-xs text-muted-foreground">{variantLabel}</p>}
                    <p className="text-xs text-muted-foreground">SKU: {item.sku} · Qty: {item.quantity}</p>
                  </div>
                  <p className="text-primary">{fmtVND(item.subtotal)}</p>
                </div>
              );
            })}
          </div>
          <Separator />
          <div className="text-sm space-y-1">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{fmtVND(order.subtotal)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Shipping</span><span>{fmtVND(order.shippingFee)}</span></div>
            {order.couponDiscount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>-{fmtVND(order.couponDiscount)}</span></div>}
            <div className="flex justify-between font-medium pt-1"><span>Total</span><span className="text-primary">{fmtVND(order.totalAmount)}</span></div>
          </div>
          {order.customerNotes && <p className="text-xs text-muted-foreground border-t pt-3">Notes: {order.customerNotes}</p>}

          {ALLOWED_NEXT[order.status]?.length > 0 && (
            <>
              <Separator />
              <div className="space-y-2">
                <p className="text-sm font-medium">Update Status</p>
                <StatusActions orderId={order.orderId} currentStatus={order.status} />
              </div>
            </>
          )}
        </div>
      ) : null}
    </DialogContent>
  );
}

export function OrderManagement() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["seller-orders", page],
    queryFn: () => getSellerOrders(page, 20),
    // Always refetch when entering the page so newly-placed orders show up immediately
    // (instead of relying on the 5-minute global staleTime cache).
    refetchOnMount: "always",
    staleTime: 0,
  });

  const orders: OrderSummaryDto[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.ceil(totalCount / 20);

  const filtered = orders.filter((o) => {
    const matchSearch = o.orderNumber.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const newCount = orders.filter((o) => o.status === "created").length;
  const inProgressCount = orders.filter((o) =>
    o.status === "confirmed" || o.status === "processing" || o.status === "shipped",
  ).length;
  const deliveredCount = orders.filter((o) => o.status === "delivered").length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-2">
        <AlertCircle className="size-8 text-destructive" />
        <p className="text-muted-foreground">Failed to load orders.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h2>Order Management</h2><p className="text-muted-foreground">Track orders containing your products</p></div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">New</p><p className="text-2xl mt-1">{newCount}</p></div><Package className="size-6 text-gray-600" /></div></CardContent></Card>
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">In Progress</p><p className="text-2xl mt-1">{inProgressCount}</p></div><Package className="size-6 text-blue-600" /></div></CardContent></Card>
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Delivered</p><p className="text-2xl mt-1">{deliveredCount}</p></div><Package className="size-6 text-green-600" /></div></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search by order number..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-full lg:w-[180px]"><Filter className="size-4 mr-2" /><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="created">New (awaiting payment)</SelectItem>
                <SelectItem value="confirmed">In Progress</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Orders</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order Number</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">No orders found.</TableCell></TableRow>
                ) : filtered.map((order) => (
                  <TableRow key={order.orderId}>
                    <TableCell className="font-mono text-sm">{order.orderNumber}</TableCell>
                    <TableCell>{order.totalItems}</TableCell>
                    <TableCell className="font-medium">{fmtVND(order.totalAmount)}</TableCell>
                    <TableCell><Badge className={STATUS_COLORS[order.status] ?? ""}>{order.status}</Badge></TableCell>
                    <TableCell className="text-muted-foreground text-sm">{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" onClick={() => setSelectedOrderId(order.orderId)}>
                            <Eye className="size-4" />
                          </Button>
                        </DialogTrigger>
                        {selectedOrderId === order.orderId && <OrderDetailDialog orderId={order.orderId} />}
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export { OrderManagement as OrdersPage };
