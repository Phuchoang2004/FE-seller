import { api, type ApiResponse } from "./client";

export type InventoryUpdatePayload = {
  quantityAvailable?: number;
  quantityReserved?: number;
  quantitySold?: number;
  reorderPoint?: number;
  reorderQuantity?: number;
};

export type InventoryData = {
  inventoryId: number;
  skuId: number;
  quantityAvailable: number;
  quantityReserved: number;
  quantitySold: number;
  reorderPoint: number;
  reorderQuantity: number;
  lastRestockedAt?: string | null;
  updatedAt: string;
};

const unwrap = <T>(res: { data: ApiResponse<T> }): T => {
  const d = res.data?.data;
  if (d === undefined || d === null) throw new Error(res.data?.message ?? "No data");
  return d;
};

export const updateInventory = async (
  skuId: number,
  payload: InventoryUpdatePayload,
): Promise<InventoryData> => {
  const res = await api.put<ApiResponse<InventoryData>>(
    `/inventories/skus/${skuId}`,
    payload,
  );
  return unwrap(res);
};
