import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, AlertTriangle, TrendingUp, Search, Filter, Download, Trash2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Badge } from "../../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Progress } from "../../ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { Pagination, paginateData } from "../../ui/pagination";
import { deleteSellerProductSku, fetchSellerSkus } from "../../../lib/api";
import { toast } from "sonner";

interface InventoryItem {
  id: number;
  productName: string;
  sku: string;
  unitPrice: number;
  currentStock: number;
  reorderPoint: number;
  optimalStock: number;
  status: "in_stock" | "low_stock" | "out_of_stock" | "overstock";
  category: string;
  location: string;
  lastRestocked?: string;
  forecastDemand: number;
}

const getInventoryStatus = (
  stock: number,
  reorderPoint: number,
  optimalStock: number,
): InventoryItem["status"] => {
  if (stock <= 0) return "out_of_stock";
  if (stock <= reorderPoint) return "low_stock";
  if (stock >= optimalStock * 1.5) return "overstock";
  return "in_stock";
};

export function InventoryManagement() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const {
    data: sellerSkus,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-skus-inventory"],
    queryFn: () => fetchSellerSkus({ pageNumber: 1, pageSize: 1000 }),
  });

  const deleteSkuMutation = useMutation({
    mutationFn: deleteSellerProductSku,
    onSuccess: () => {
      toast.success("SKU removed");
      queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] });
    },
    onError: (err: any) => {
      const message = err?.response?.data?.message || err?.message || "Unable to remove SKU";
      toast.error(message);
    },
  });

  const inventoryData = useMemo<InventoryItem[]>(() => {
    return (sellerSkus?.items ?? []).map((sku) => {
      const stock = Number(sku.stock ?? 0);
      const unitPrice = Number(sku.price ?? 0);
      const demand = Math.max(5, Math.round((stock + 20) / 2));
      const optimal = Math.max(20, Math.max(stock, demand) * 2);
      const reorderPoint = Math.max(5, Math.ceil(optimal * 0.25));
      return {
        id: sku.skuId ?? 0,
        productName: sku.productName || "Unnamed product",
        sku: sku.sku || "-",
        unitPrice,
        currentStock: stock,
        reorderPoint,
        optimalStock: optimal,
        status: getInventoryStatus(stock, reorderPoint, optimal),
        category: "General",
        location: "Main Warehouse",
        lastRestocked: undefined,
        forecastDemand: demand,
      };
    });
  }, [sellerSkus]);

  const categoryOptions = useMemo(() => {
    return Array.from(new Set(inventoryData.map((item) => item.category)));
  }, [inventoryData]);

  const getStatusColor = (status: InventoryItem["status"]) => {
    const colors = {
      in_stock: "bg-green-500/10 text-green-700 dark:text-green-400",
      low_stock: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
      out_of_stock: "bg-red-500/10 text-red-700 dark:text-red-400",
      overstock: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    };
    return colors[status];
  };

  const getStatusLabel = (status: InventoryItem["status"]) => 
    status.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

  const filteredInventory = useMemo(() => {
    return inventoryData.filter((item) => {
      const matchesSearch = item.productName.toLowerCase().includes(searchTerm.toLowerCase()) || item.sku.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [searchTerm, statusFilter, categoryFilter]);

  const paginatedInventory = useMemo(() => {
    return paginateData(filteredInventory, currentPage, pageSize);
  }, [filteredInventory, currentPage, pageSize]);

  const handlePageChange = (page: number, size: number) => {
    setCurrentPage(page);
    setPageSize(size);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const handleCategoryFilterChange = (value: string) => {
    setCategoryFilter(value);
    setCurrentPage(1);
  };

  const totalValue = inventoryData.reduce((sum, item) => sum + item.currentStock * item.unitPrice, 0);
  const lowStockCount = inventoryData.filter((item) => item.status === "low_stock").length;
  const outOfStockCount = inventoryData.filter((item) => item.status === "out_of_stock").length;
  const totalItems = inventoryData.reduce((sum, item) => sum + item.currentStock, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2>Inventory Management</h2>
          <p className="text-muted-foreground">Track stock levels and manage inventory</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="size-4 mr-2" />
            Refresh
          </Button>
          <Button>
            <Download className="size-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-muted-foreground">Total Items</p><p className="text-2xl mt-1">{totalItems}</p></div>
              <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center"><Package className="size-6 text-primary" /></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-muted-foreground">Low Stock Alerts</p><p className="text-2xl mt-1">{lowStockCount}</p></div>
              <div className="size-12 rounded-full bg-yellow-500/10 flex items-center justify-center"><AlertTriangle className="size-6 text-yellow-600" /></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-muted-foreground">Out of Stock</p><p className="text-2xl mt-1">{outOfStockCount}</p></div>
              <div className="size-12 rounded-full bg-red-500/10 flex items-center justify-center"><AlertTriangle className="size-6 text-red-600" /></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-muted-foreground">Total Value</p><p className="text-2xl mt-1">${totalValue.toLocaleString()}</p></div>
              <div className="size-12 rounded-full bg-green-500/10 flex items-center justify-center"><TrendingUp className="size-6 text-green-600" /></div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search by product name or SKU..." value={searchTerm} onChange={(e) => handleSearchChange(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
              <SelectTrigger className="w-full lg:w-[180px]"><Filter className="size-4 mr-2" /><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="in_stock">In Stock</SelectItem>
                <SelectItem value="low_stock">Low Stock</SelectItem>
                <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                <SelectItem value="overstock">Overstock</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={handleCategoryFilterChange}>
              <SelectTrigger className="w-full lg:w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categoryOptions.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Inventory Items</CardTitle></CardHeader>
        <CardContent>
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="forecast">AI Forecast</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Current Stock</TableHead>
                      <TableHead>Stock Level</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Last Restocked</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-10">
                          Loading inventory...
                        </TableCell>
                      </TableRow>
                    ) : error ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-red-600 py-10">
                          Failed to load inventory data.
                        </TableCell>
                      </TableRow>
                    ) : paginatedInventory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-10">
                          No inventory items found.
                        </TableCell>
                      </TableRow>
                    ) : paginatedInventory.map((item) => {
                      const stockPercentage = (item.currentStock / item.optimalStock) * 100;
                      return (
                        <TableRow key={item.id}>
                          <TableCell><div><p>{item.productName}</p><p className="text-sm text-muted-foreground">{item.category}</p></div></TableCell>
                          <TableCell className="font-mono text-sm">{item.sku}</TableCell>
                          <TableCell><span className="font-medium">{item.currentStock}</span><span className="text-muted-foreground"> / {item.optimalStock}</span></TableCell>
                          <TableCell><div className="space-y-1 w-32"><Progress value={stockPercentage} /><p className="text-xs text-muted-foreground">{stockPercentage.toFixed(0)}%</p></div></TableCell>
                          <TableCell><Badge className={getStatusColor(item.status)}>{getStatusLabel(item.status)}</Badge></TableCell>
                          <TableCell>{item.location}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {item.lastRestocked ? new Date(item.lastRestocked).toLocaleDateString() : "-"}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deleteSkuMutation.isPending}
                              onClick={() => deleteSkuMutation.mutate(item.id)}
                            >
                              <Trash2 className="size-4 mr-1" />
                              Remove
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
                total={filteredInventory.length}
                onChange={handlePageChange}
              />
            </TabsContent>

            <TabsContent value="forecast" className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Current Stock</TableHead>
                      <TableHead>Forecasted Demand</TableHead>
                      <TableHead>Reorder Point</TableHead>
                      <TableHead>Suggested Reorder</TableHead>
                      <TableHead>Priority</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedInventory.map((item) => {
                      const daysUntilReorder = Math.max(0, Math.floor((item.currentStock - item.reorderPoint) / (item.forecastDemand / 30)));
                      const suggestedReorder = Math.max(0, item.optimalStock - item.currentStock);
                      const priority = item.currentStock < item.reorderPoint ? "high" : daysUntilReorder < 7 ? "medium" : "low";
                      return (
                        <TableRow key={item.id}>
                          <TableCell><div><p>{item.productName}</p><p className="text-sm text-muted-foreground">{item.sku}</p></div></TableCell>
                          <TableCell className="font-medium">{item.currentStock}</TableCell>
                          <TableCell><div className="flex items-center gap-2"><TrendingUp className="size-4 text-primary" /><span>{item.forecastDemand} / month</span></div></TableCell>
                          <TableCell>{item.reorderPoint}</TableCell>
                          <TableCell><span className="font-medium">{suggestedReorder} units</span>{daysUntilReorder > 0 && <p className="text-xs text-muted-foreground">~{daysUntilReorder} days</p>}</TableCell>
                          <TableCell>
                            <Badge className={priority === "high" ? "bg-red-500/10 text-red-700 dark:text-red-400" : priority === "medium" ? "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" : "bg-green-500/10 text-green-700 dark:text-green-400"}>
                              {priority.charAt(0).toUpperCase() + priority.slice(1)}
                            </Badge>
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
                total={filteredInventory.length}
                onChange={handlePageChange}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

export { InventoryManagement as InventoryPage };
