import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, Loader2, AlertCircle, Search, Filter, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { PortalStatusBadge } from "../../shared/components/portal-status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../ui/dialog";
import { Popover, PopoverTrigger, PopoverContent, PopoverClose } from "../../ui/popover";
import { Textarea } from "../../ui/textarea";
import { Label } from "../../ui/label";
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
import { Pagination } from "../../ui/pagination";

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
  confirmed: { label: "Confirm",         icon: CheckCircle2, variant: "outline" },
  delivered: { label: "Mark Completed", icon: CheckCircle2, variant: "default" },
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
  const [cancelReason, setCancelReason] = useState("");

  const mutation = useMutation({
    mutationFn: ({ status, notes }: { status: SellerStatus; notes?: string }) =>
      updateSellerOrderStatus(orderId, status, notes),
    onSuccess: (_data, vars) => {
      const label = vars.status === "delivered" ? "completed" : vars.status;
      toast.success(`Order marked as ${label}`);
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
        const isPending = mutation.isPending && mutation.variables?.status === s;
        const iconEl = isPending ? (
          <Loader2 className="size-3.5 mr-1 animate-spin" />
        ) : (
          <Icon className="size-3.5 mr-1" />
        );

        // Cancelling needs a reason — the backend requires it and the buyer is
        // emailed the reason. Confirm via a popover instead of window.confirm.
        if (s === "cancelled") {
          return (
            <Popover key={s}>
              <PopoverTrigger asChild>
                <Button size="sm" variant={cfg.variant} disabled={mutation.isPending}>
                  {iconEl}
                  {cfg.label}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Cancel this order?</p>
                  <p className="text-xs text-muted-foreground">
                    This cannot be undone. The buyer is notified by email with the
                    reason you give below.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`cancel-reason-${orderId}`} className="text-xs">
                    Reason for cancelling <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id={`cancel-reason-${orderId}`}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Out of stock, unable to fulfil this order…"
                    rows={3}
                    maxLength={500}
                    className="text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <PopoverClose asChild>
                    <Button variant="outline" size="sm">
                      Keep order
                    </Button>
                  </PopoverClose>
                  <PopoverClose asChild>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!cancelReason.trim()}
                      onClick={() =>
                        mutation.mutate({ status: "cancelled", notes: cancelReason.trim() })
                      }
                    >
                      Cancel order
                    </Button>
                  </PopoverClose>
                </div>
              </PopoverContent>
            </Popover>
          );
        }

        return (
          <Button
            key={s}
            size="sm"
            variant={cfg.variant}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ status: s })}
          >
            {iconEl}
            {cfg.label}
          </Button>
        );
      })}
    </div>
  );
}

const STATUS_DISPLAY: Record<string, string> = {
  delivered: "completed",
};

const fmtStatus = (status: string) => STATUS_DISPLAY[status] ?? status;

const fmtVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Math.round(n));

function PaymentPill({ status }: { status: string }) {
  if (status === "failed") {
    return <PortalStatusBadge status="failed" label="Payment Failed" />;
  }
  const key = status === "completed" ? "paid" : status === "pending" ? "unpaid" : status;
  return <PortalStatusBadge status={key} />;
}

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
              <div>
                <p className="text-muted-foreground">Status</p>
                <div className="flex flex-col items-start gap-1">
                  <PortalStatusBadge
                    status={order.status}
                    label={order.status === "delivered" ? "Completed" : fmtStatus(order.status)}
                  />
                  <PaymentPill status={order.paymentStatus} />
                </div>
              </div>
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
            <div className="flex justify-between text-muted-foreground"><span>Tax</span><span>{fmtVND(order.taxAmount)}</span></div>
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
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["seller-orders", page, pageSize],
    queryFn: () => getSellerOrders(page, pageSize),
    // Always refetch when entering the page so newly-placed orders show up immediately
    // (instead of relying on the 5-minute global staleTime cache).
    refetchOnMount: "always",
    staleTime: 0,
  });

  const orders: OrderSummaryDto[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;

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
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Order Management</h2>
          <p className="text-muted-foreground">Track orders containing your products</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New</CardTitle>
            <Package className="size-4 text-gray-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{newCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Package className="size-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inProgressCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <Package className="size-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deliveredCount}</div>
          </CardContent>
        </Card>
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
                <SelectItem value="delivered">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Orders</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order Number</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">No orders found.</TableCell></TableRow>
                ) : filtered.map((order) => (
                  <TableRow key={order.orderId}>
                    <TableCell className="font-mono text-sm">{order.orderNumber}</TableCell>
                    <TableCell>{order.totalItems}</TableCell>
                    <TableCell className="font-medium">{fmtVND(order.totalAmount)}</TableCell>
                    <TableCell>
                      <PortalStatusBadge
                        status={order.status}
                        label={order.status === "delivered" ? "Completed" : fmtStatus(order.status)}
                      />
                    </TableCell>
                    <TableCell><PaymentPill status={order.paymentStatus} /></TableCell>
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
          {totalCount > 0 && (
            <Pagination
              current={page}
              pageSize={pageSize}
              total={totalCount}
              onChange={(nextPage, nextSize) => {
                setPage(nextPage);
                setPageSize(nextSize);
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export { OrderManagement as OrdersPage };
