import { api, type ApiResponse } from "./client";

export type OrderItemDto = {
  orderItemId: number;
  skuId: number;
  productName: string;
  sku: string;
  variantDescription?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  sellerId: number;
};

export type OrderDto = {
  orderId: number;
  orderNumber: string;
  userId: number;
  status: string;
  paymentStatus: string;
  subtotal: number;
  shippingFee: number;
  taxAmount: number;
  couponCode?: string;
  couponDiscount: number;
  totalAmount: number;
  currency: string;
  customerNotes?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDto[];
};

export type OrderSummaryDto = {
  orderId: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  totalItems: number;
  currency: string;
  createdAt: string;
};

export type PagedOrders = {
  items: OrderSummaryDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
};

const unwrap = <T>(res: { data: ApiResponse<T> }): T => {
  const d = res.data?.data;
  if (d === undefined || d === null) throw new Error(res.data?.message ?? "No data returned");
  return d;
};

export const getSellerOrders = async (pageNumber = 1, pageSize = 20): Promise<PagedOrders> => {
  const res = await api.get<ApiResponse<PagedOrders>>("/orders/seller", {
    params: { pageNumber, pageSize },
  });
  return unwrap(res);
};

export const getSellerOrder = async (orderId: number): Promise<OrderDto> => {
  const res = await api.get<ApiResponse<OrderDto>>(`/orders/seller/${orderId}`);
  return unwrap(res);
};

export type SellerStatus = "confirmed" | "delivered" | "cancelled";

export const updateSellerOrderStatus = async (
  orderId: number,
  status: SellerStatus,
  notes?: string,
): Promise<OrderDto> => {
  const res = await api.put<ApiResponse<OrderDto>>(
    `/orders/seller/${orderId}/status`,
    { status, notes },
  );
  return unwrap(res);
};
