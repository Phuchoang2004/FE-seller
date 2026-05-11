import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Package, AlertTriangle, TrendingUp, Search, Filter,
  RefreshCw, Edit2, XCircle, CheckCircle2, Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Badge } from "../../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Progress } from "../../ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "../../ui/dialog";
import { Label } from "../../ui/label";
import { Pagination, paginateData } from "../../ui/pagination";
import { fetchSellerSkus } from "../../../lib/api/products";
import { updateInventory, type InventoryUpdatePayload } from "../../../lib/api/inventories";
import { type ProductSku } from "../../../lib/api/products";
import { toast } from "sonner";

// ── Status helpers ────────────────────────────────────────────────────────────

type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

const getStockStatus = (stock: number, reorderPoint: number): StockStatus => {
  if (stock <= 0) return "out_of_stock";
  if (stock <= reorderPoint) return "low_stock";
  return "in_stock";
};

const STATUS_STYLE: Record<StockStatus, string> = {
  in_stock:    "bg-green-500/10 text-green-700 dark:text-green-400",
  low_stock:   "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  out_of_stock:"bg-red-500/10 text-red-700 dark:text-red-400",
};
const STATUS_LABEL: Record<StockStatus, string> = {
  in_stock:    "In Stock",
  low_stock:   "Low Stock",
  out_of_stock:"Out of Stock",
};

// Internal SKU attribute keys we don't want to show as variant chips
const RESERVED_ATTR_KEYS = new Set([
  "sellerSku", "SellerSku", "sellerSKU",
  "parentSku", "ParentSku",
  "sku", "Sku",
]);

/**
 * Parse a SKU's `variantAttributes` JSON string into a list of {key, value}
 * pairs to display alongside the product name. This makes two SKUs with the
 * same product name but different attributes distinguishable.
 *
 * Empty values are kept on purpose (e.g. malformed `{"Black":""}` from older
 * data still gets surfaced as "Black" rather than disappearing).
 */
const parseVariantPairs = (raw?: string | null): { key: string; value: string }[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    return Object.entries(parsed)
      .filter(([k, v]) => {
        if (RESERVED_ATTR_KEYS.has(k)) return false;
        if (typeof v === "object") return false;
        // Drop entries where BOTH key and value are blank
        const valStr = v == null ? "" : String(v);
        return k.trim().length > 0 || valStr.length > 0;
      })
      .map(([k, v]) => ({ key: k, value: v == null ? "" : String(v) }));
  } catch {
    return [];
  }
};

// ── Edit Dialog ───────────────────────────────────────────────────────────────

type EditState = {
  skuId: number;
  productName: string;
  sku: string;
  quantityAvailable: number;
  reorderPoint: number;
  reorderQuantity: number;
};

function EditInventoryDialog({
  item,
  onClose,
}: {
  item: EditState;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  // Store as strings so the user can fully clear a field before typing a new value.
  // Storing numbers causes the "0 can't be deleted" problem: Number("") === 0,
  // which snaps the input back to "0" on every keystroke.
  const [form, setForm] = useState({
    quantityAvailable: String(item.quantityAvailable),
    reorderPoint: String(item.reorderPoint),
    reorderQuantity: String(item.reorderQuantity),
  });

  const toInt = (v: string) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const mutation = useMutation({
    mutationFn: (payload: InventoryUpdatePayload) => updateInventory(item.skuId, payload),
    onSuccess: () => {
      toast.success("Inventory updated");
      // Invalidate inventory cache AND products cache so both pages stay in sync
      queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["seller-all-products"] });
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? "Failed to update inventory");
    },
  });

  const handleSave = () => {
    mutation.mutate({
      quantityAvailable: toInt(form.quantityAvailable),
      reorderPoint: toInt(form.reorderPoint),
      reorderQuantity: toInt(form.reorderQuantity),
    });
  };

  const field = (
    id: keyof typeof form,
    label: string,
    hint?: string,
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        value={form[id]}
        onChange={(e) => setForm((f) => ({ ...f, [id]: e.target.value }))}
        onBlur={(e) => {
          // Normalise on blur: empty → "0", negative → "0"
          const n = parseInt(e.target.value, 10);
          setForm((f) => ({ ...f, [id]: String(Number.isFinite(n) && n >= 0 ? n : 0) }));
        }}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Inventory</DialogTitle>
          <p className="text-sm text-muted-foreground font-mono">{item.productName} · {item.sku}</p>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {field("quantityAvailable", "Available Stock", "Units currently available for purchase")}
          {field("reorderPoint", "Reorder Point", "Alert triggers when stock falls to or below this level")}
          {field("reorderQuantity", "Reorder Quantity", "Suggested restock amount when reorder point is hit")}
        </div>

        {/* Live status preview */}
        {(() => {
          const avail = toInt(form.quantityAvailable);
          const rop   = toInt(form.reorderPoint);
          return (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm flex items-center gap-2">
              {avail <= 0
                ? <><XCircle className="size-4 text-red-500" /> <span className="text-red-600 dark:text-red-400">Out of Stock — no units available</span></>
                : avail <= rop
                ? <><AlertTriangle className="size-4 text-yellow-500" /> <span className="text-yellow-700 dark:text-yellow-400">Low Stock — below reorder point, consider restocking</span></>
                : <><CheckCircle2 className="size-4 text-green-500" /> <span className="text-green-700 dark:text-green-400">In Stock</span></>
              }
            </div>
          );
        })()}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
          <Button onClick={handleSave} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export function InventoryManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editItem, setEditItem] = useState<EditState | null>(null);

  const { data: sellerSkus, isLoading, error, refetch } = useQuery({
    queryKey: ["seller-skus-inventory"],
    queryFn: () => fetchSellerSkus({ pageNumber: 1, pageSize: 1000 }),
  });

  const allItems = useMemo<(ProductSku & { status: StockStatus })[]>(() => {
    return (sellerSkus?.items ?? []).map((sku) => ({
      ...sku,
      status: getStockStatus(sku.stock, sku.reorderPoint ?? 0),
    }));
  }, [sellerSkus]);

  const outOfStock  = useMemo(() => allItems.filter((i) => i.status === "out_of_stock"), [allItems]);
  const lowStock    = useMemo(() => allItems.filter((i) => i.status === "low_stock"),    [allItems]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return allItems.filter((item) => {
      const variantText = parseVariantPairs(item.variantAttributes)
        .map((p) => `${p.key} ${p.value}`)
        .join(" ")
        .toLowerCase();
      const matchesSearch =
        !q ||
        (item.productName ?? "").toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        variantText.includes(q);
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [allItems, searchTerm, statusFilter]);

  const paginatedItems = useMemo(
    () => paginateData(filteredItems, currentPage, pageSize),
    [filteredItems, currentPage, pageSize],
  );

  const totalValue = allItems.reduce((sum, i) => sum + i.stock * i.price, 0);

  const openEdit = (sku: ProductSku) =>
    setEditItem({
      skuId: sku.skuId!,
      productName: sku.productName ?? "Unknown",
      sku: sku.sku,
      quantityAvailable: sku.stock,
      reorderPoint: sku.reorderPoint ?? 0,
      reorderQuantity: sku.reorderQuantity ?? 0,
    });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Inventory Management</h2>
          <p className="text-muted-foreground">Track stock levels, set reorder points, and update quantities</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="size-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* ── Warning Banners ─────────────────────────────────────────────── */}
      {outOfStock.length > 0 && (
        <Card className="border-red-500/40 bg-red-500/5">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400 shrink-0">
              <XCircle className="size-5" />
              <span className="font-semibold">{outOfStock.length} Out of Stock</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {outOfStock.slice(0, 6).map((i) => (
                <button
                  key={i.skuId}
                  onClick={() => openEdit(i)}
                  className="text-xs rounded px-2 py-0.5 bg-red-500/15 text-red-700 dark:text-red-400 hover:bg-red-500/25 transition-colors font-mono"
                >
                  {i.sku}
                </button>
              ))}
              {outOfStock.length > 6 && (
                <span className="text-xs text-red-500">+{outOfStock.length - 6} more</span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {lowStock.length > 0 && (
        <Card className="border-yellow-500/40 bg-yellow-500/5">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400 shrink-0">
              <AlertTriangle className="size-5" />
              <span className="font-semibold">{lowStock.length} Low Stock</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStock.slice(0, 6).map((i) => (
                <button
                  key={i.skuId}
                  onClick={() => openEdit(i)}
                  className="text-xs rounded px-2 py-0.5 bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-500/25 transition-colors font-mono"
                >
                  {i.sku} ({i.stock}/{i.reorderPoint ?? 0})
                </button>
              ))}
              {lowStock.length > 6 && (
                <span className="text-xs text-yellow-600">+{lowStock.length - 6} more</span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── KPI Cards ────────────────────────────────────────────────────── */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total SKUs</p>
              <p className="text-2xl font-bold mt-1">{allItems.length}</p>
            </div>
            <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Package className="size-6 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Low Stock</p>
              <p className="text-2xl font-bold mt-1 text-yellow-600">{lowStock.length}</p>
            </div>
            <div className="size-12 rounded-full bg-yellow-500/10 flex items-center justify-center">
              <AlertTriangle className="size-6 text-yellow-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Out of Stock</p>
              <p className="text-2xl font-bold mt-1 text-red-600">{outOfStock.length}</p>
            </div>
            <div className="size-12 rounded-full bg-red-500/10 flex items-center justify-center">
              <XCircle className="size-6 text-red-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Stock Value</p>
              <p className="text-2xl font-bold mt-1">
                {totalValue >= 1_000_000
                  ? `${(totalValue / 1_000_000).toFixed(1)}M ₫`
                  : `${(totalValue / 1_000).toFixed(0)}K ₫`}
              </p>
            </div>
            <div className="size-12 rounded-full bg-green-500/10 flex items-center justify-center">
              <TrendingUp className="size-6 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Search by product name or SKU..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-full lg:w-[180px]">
                <Filter className="size-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="in_stock">In Stock</SelectItem>
                <SelectItem value="low_stock">Low Stock</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* ── Table ────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Inventory Items</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="stock">
            <TabsList>
              <TabsTrigger value="stock">Stock Levels</TabsTrigger>
              <TabsTrigger value="reorder">Reorder Overview</TabsTrigger>
            </TabsList>

            {/* ── Stock Levels tab ── */}
            <TabsContent value="stock" className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead className="text-right">Reserved</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last Restocked</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12">
                          <Loader2 className="size-6 animate-spin mx-auto text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    ) : error ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-red-600 py-10">
                          Failed to load inventory data.
                        </TableCell>
                      </TableRow>
                    ) : paginatedItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-10">
                          No items found.
                        </TableCell>
                      </TableRow>
                    ) : paginatedItems.map((item) => {
                      const reorderPoint = item.reorderPoint ?? 0;
                      const pct = reorderPoint > 0
                        ? Math.min(100, Math.round((item.stock / (reorderPoint * 2)) * 100))
                        : item.stock > 0 ? 100 : 0;
                      return (
                        <TableRow key={item.skuId}>
                          <TableCell>
                            <p className="font-medium text-sm">{item.productName}</p>
                            {(() => {
                              const pairs = parseVariantPairs(item.variantAttributes);
                              // Always show a disambiguator. When variant attrs are missing
                              // or empty, fall back to the SKU code so identical product
                              // names still render distinct rows.
                              if (pairs.length === 0) {
                                return (
                                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                                    {item.sku}
                                  </p>
                                );
                              }
                              return (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {pairs.map((p, i) => (
                                    <span
                                      key={`${p.key}-${i}`}
                                      className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                    >
                                      {p.key && (
                                        <span className="uppercase tracking-wide opacity-70">{p.key}:</span>
                                      )}
                                      <span className="text-foreground/80">{p.value || "—"}</span>
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {item.sku}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {item.stock}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground text-sm">
                            {item.quantityReserved ?? 0}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1 w-28">
                              <Progress value={pct} className="h-1.5" />
                              <p className="text-xs text-muted-foreground">
                                {item.stock} / {reorderPoint > 0 ? `${reorderPoint * 2} (2× reorder)` : "—"}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={STATUS_STYLE[item.status]}>
                              {STATUS_LABEL[item.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {item.lastRestockedAt
                              ? new Date(item.lastRestockedAt).toLocaleDateString()
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(item)}
                            >
                              <Edit2 className="size-4 mr-1" />
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={currentPage}
                pageSize={pageSize}
                total={filteredItems.length}
                onChange={(page, size) => { setCurrentPage(page); setPageSize(size); }}
              />
            </TabsContent>

            {/* ── Reorder Overview tab ── */}
            <TabsContent value="reorder" className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead className="text-right">Reorder Point</TableHead>
                      <TableHead className="text-right">Reorder Qty</TableHead>
                      <TableHead>Needs Restock?</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedItems.map((item) => {
                      const reorderPoint = item.reorderPoint ?? 0;
                      const needsRestock = item.stock <= reorderPoint;
                      return (
                        <TableRow key={item.skuId}>
                          <TableCell>
                            <p className="font-medium text-sm">{item.productName}</p>
                            {(() => {
                              const pairs = parseVariantPairs(item.variantAttributes);
                              if (pairs.length === 0) {
                                return (
                                  <p className="text-xs font-mono text-muted-foreground">{item.sku}</p>
                                );
                              }
                              return (
                                <>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {pairs.map((p, i) => (
                                      <span
                                        key={`${p.key}-${i}`}
                                        className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                      >
                                        {p.key && (
                                          <span className="uppercase tracking-wide opacity-70">{p.key}:</span>
                                        )}
                                        <span className="text-foreground/80">{p.value || "—"}</span>
                                      </span>
                                    ))}
                                  </div>
                                  <p className="text-xs font-mono text-muted-foreground mt-1">{item.sku}</p>
                                </>
                              );
                            })()}
                          </TableCell>
                          <TableCell className="text-right font-semibold">{item.stock}</TableCell>
                          <TableCell className="text-right">{reorderPoint}</TableCell>
                          <TableCell className="text-right">{item.reorderQuantity ?? 0}</TableCell>
                          <TableCell>
                            {needsRestock ? (
                              <Badge className="bg-red-500/10 text-red-700 dark:text-red-400 flex items-center gap-1 w-fit">
                                <AlertTriangle className="size-3" />
                                Restock now
                              </Badge>
                            ) : (
                              <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 w-fit">
                                OK
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                              <Edit2 className="size-4 mr-1" />
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={currentPage}
                pageSize={pageSize}
                total={filteredItems.length}
                onChange={(page, size) => { setCurrentPage(page); setPageSize(size); }}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* ── Edit Dialog ──────────────────────────────────────────────────── */}
      {editItem && (
        <EditInventoryDialog item={editItem} onClose={() => setEditItem(null)} />
      )}
    </div>
  );
}

export { InventoryManagement as InventoryPage };
