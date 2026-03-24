import { useState, useMemo } from "react";
import { Package, Truck, CheckCircle, Clock, XCircle, Search, Filter, Eye, Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Badge } from "../../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../../ui/dialog";
import { Separator } from "../../ui/separator";
import { ImageWithFallback } from "../../figma/ImageWithFallback";
import { Pagination, paginateData } from "../../ui/pagination";

interface Order {
  id: string;
  orderNumber: string;
  customer: { name: string; email: string };
  items: Array<{ id: string; name: string; quantity: number; price: number; image: string }>;
  total: number;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  paymentStatus: "paid" | "pending" | "refunded";
  shippingAddress: string;
  orderDate: string;
  trackingNumber?: string;
}

const ordersData: Order[] = [
  { id: "1", orderNumber: "ORD-2025-1234", customer: { name: "John Doe", email: "john.doe@example.com" }, items: [{ id: "1", name: "Wireless Headphones Pro", quantity: 1, price: 299.99, image: "https://images.unsplash.com/photo-1717996563514-e3519f9ef9f7?w=200" }], total: 299.99, status: "shipped", paymentStatus: "paid", shippingAddress: "123 Main St, San Francisco, CA 94102", orderDate: "2025-11-20", trackingNumber: "TRK123456789" },
  { id: "2", orderNumber: "ORD-2025-1235", customer: { name: "Jane Smith", email: "jane.smith@example.com" }, items: [{ id: "2", name: "Summer Collection Dress", quantity: 2, price: 89.99, image: "https://images.unsplash.com/photo-1557153730-57fbae1cfae4?w=200" }], total: 179.98, status: "processing", paymentStatus: "paid", shippingAddress: "456 Oak Ave, Los Angeles, CA 90001", orderDate: "2025-11-21" },
  { id: "3", orderNumber: "ORD-2025-1236", customer: { name: "Mike Johnson", email: "mike.j@example.com" }, items: [{ id: "3", name: "Gaming Mouse RGB", quantity: 1, price: 79.99, image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=200" }], total: 79.99, status: "pending", paymentStatus: "paid", shippingAddress: "789 Pine Rd, Seattle, WA 98101", orderDate: "2025-11-22" },
  { id: "4", orderNumber: "ORD-2025-1237", customer: { name: "Sarah Williams", email: "sarah.w@example.com" }, items: [{ id: "4", name: "Yoga Mat Premium", quantity: 1, price: 49.99, image: "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=200" }], total: 49.99, status: "delivered", paymentStatus: "paid", shippingAddress: "321 Elm St, Portland, OR 97201", orderDate: "2025-11-18", trackingNumber: "TRK987654321" },
  { id: "5", orderNumber: "ORD-2025-1238", customer: { name: "Robert Brown", email: "robert.b@example.com" }, items: [{ id: "5", name: "Mechanical Keyboard", quantity: 1, price: 149.99, image: "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?w=200" }], total: 149.99, status: "cancelled", paymentStatus: "refunded", shippingAddress: "654 Maple Dr, Austin, TX 78701", orderDate: "2025-11-19" },
];

export function OrderManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const getStatusColor = (status: Order["status"]) => {
    const colors = {
      pending: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
      processing: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
      shipped: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
      delivered: "bg-green-500/10 text-green-700 dark:text-green-400",
      cancelled: "bg-red-500/10 text-red-700 dark:text-red-400",
    };
    return colors[status];
  };

  const getStatusIcon = (status: Order["status"]) => {
    const icons = { pending: <Clock className="size-4" />, processing: <Package className="size-4" />, shipped: <Truck className="size-4" />, delivered: <CheckCircle className="size-4" />, cancelled: <XCircle className="size-4" /> };
    return icons[status];
  };

  const filteredOrders = useMemo(() => {
    return ordersData.filter((order) => {
      const matchesSearch = order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) || order.customer.name.toLowerCase().includes(searchTerm.toLowerCase()) || order.customer.email.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [searchTerm, statusFilter]);

  const paginatedOrders = useMemo(() => {
    return paginateData(filteredOrders, currentPage, pageSize);
  }, [filteredOrders, currentPage, pageSize]);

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

  const pendingCount = ordersData.filter((o) => o.status === "pending").length;
  const processingCount = ordersData.filter((o) => o.status === "processing").length;
  const shippedCount = ordersData.filter((o) => o.status === "shipped").length;
  const totalRevenue = ordersData.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h2>Order Management</h2><p className="text-muted-foreground">Manage and track customer orders</p></div>
        <Button><Download className="size-4 mr-2" />Export Orders</Button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Pending</p><p className="text-2xl mt-1">{pendingCount}</p></div><div className="size-12 rounded-full bg-yellow-500/10 flex items-center justify-center"><Clock className="size-6 text-yellow-600" /></div></div></CardContent></Card>
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Processing</p><p className="text-2xl mt-1">{processingCount}</p></div><div className="size-12 rounded-full bg-blue-500/10 flex items-center justify-center"><Package className="size-6 text-blue-600" /></div></div></CardContent></Card>
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Shipped</p><p className="text-2xl mt-1">{shippedCount}</p></div><div className="size-12 rounded-full bg-purple-500/10 flex items-center justify-center"><Truck className="size-6 text-purple-600" /></div></div></CardContent></Card>
        <Card><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">Total Revenue</p><p className="text-2xl mt-1">${totalRevenue.toLocaleString()}</p></div><div className="size-12 rounded-full bg-green-500/10 flex items-center justify-center"><CheckCircle className="size-6 text-green-600" /></div></div></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search by order number, customer..." value={searchTerm} onChange={(e) => handleSearchChange(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
              <SelectTrigger className="w-full lg:w-[180px]"><Filter className="size-4 mr-2" /><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="shipped">Shipped</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Orders</CardTitle></CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order Number</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-sm">{order.orderNumber}</TableCell>
                    <TableCell><div><p>{order.customer.name}</p><p className="text-sm text-muted-foreground">{order.customer.email}</p></div></TableCell>
                    <TableCell>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</TableCell>
                    <TableCell className="font-medium">${order.total.toFixed(2)}</TableCell>
                    <TableCell><Badge className={getStatusColor(order.status)}><span className="flex items-center gap-1">{getStatusIcon(order.status)}{order.status.charAt(0).toUpperCase() + order.status.slice(1)}</span></Badge></TableCell>
                    <TableCell><Badge className={order.paymentStatus === "paid" ? "bg-green-500/10 text-green-700 dark:text-green-400" : order.paymentStatus === "refunded" ? "bg-red-500/10 text-red-700 dark:text-red-400" : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"}>{order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}</Badge></TableCell>
                    <TableCell className="text-muted-foreground text-sm">{new Date(order.orderDate).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Dialog>
                        <DialogTrigger asChild><Button variant="ghost" size="sm" onClick={() => setSelectedOrder(order)}><Eye className="size-4" /></Button></DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader><DialogTitle>Order Details</DialogTitle></DialogHeader>
                          {selectedOrder && (
                            <div className="space-y-6">
                              <div className="grid md:grid-cols-2 gap-4">
                                <div><p className="text-sm text-muted-foreground">Order Number</p><p className="font-mono">{selectedOrder.orderNumber}</p></div>
                                <div><p className="text-sm text-muted-foreground">Order Date</p><p>{new Date(selectedOrder.orderDate).toLocaleDateString()}</p></div>
                                <div><p className="text-sm text-muted-foreground">Status</p><Badge className={getStatusColor(selectedOrder.status)}>{selectedOrder.status.charAt(0).toUpperCase() + selectedOrder.status.slice(1)}</Badge></div>
                                <div><p className="text-sm text-muted-foreground">Payment Status</p><Badge>{selectedOrder.paymentStatus.charAt(0).toUpperCase() + selectedOrder.paymentStatus.slice(1)}</Badge></div>
                              </div>
                              <Separator />
                              <div><p className="text-sm text-muted-foreground mb-2">Customer</p><p>{selectedOrder.customer.name}</p><p className="text-sm text-muted-foreground">{selectedOrder.customer.email}</p></div>
                              <div><p className="text-sm text-muted-foreground mb-2">Shipping Address</p><p>{selectedOrder.shippingAddress}</p></div>
                              {selectedOrder.trackingNumber && (<div><p className="text-sm text-muted-foreground mb-2">Tracking Number</p><p className="font-mono">{selectedOrder.trackingNumber}</p></div>)}
                              <Separator />
                              <div>
                                <p className="text-sm text-muted-foreground mb-4">Order Items</p>
                                <div className="space-y-4">
                                  {selectedOrder.items.map((item) => (
                                    <div key={item.id} className="flex gap-4">
                                      <div className="size-16 rounded-lg overflow-hidden"><ImageWithFallback src={item.image} alt={item.name} className="w-full h-full object-cover" /></div>
                                      <div className="flex-1"><p>{item.name}</p><p className="text-sm text-muted-foreground">Qty: {item.quantity}</p></div>
                                      <p className="text-primary">${(item.price * item.quantity).toFixed(2)}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <Separator />
                              <div className="space-y-2">
                                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>${selectedOrder.total.toFixed(2)}</span></div>
                                <div className="flex justify-between"><span>Total</span><span className="text-primary text-lg">${selectedOrder.total.toFixed(2)}</span></div>
                              </div>
                            </div>
                          )}
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            current={currentPage}
            pageSize={pageSize}
            total={filteredOrders.length}
            onChange={handlePageChange}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export { OrderManagement as OrdersPage };
