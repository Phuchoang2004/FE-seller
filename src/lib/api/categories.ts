import { api, ApiResponse } from "./client";

export type Category = {
  categoryId: number;
  categoryName: string;
  slug: string;
  parentCategoryId?: number;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
};

const unwrapData = <T>(response: ApiResponse<T> | Record<string, any>): T | undefined => {
  return (response as any)?.data ?? (response as any)?.Data;
};

const mapCategory = (category: any): Category => ({
  categoryId: category?.categoryId ?? category?.CategoryId ?? 0,
  categoryName: category?.categoryName ?? category?.CategoryName ?? "",
  slug: category?.slug ?? category?.Slug ?? "",
  parentCategoryId: category?.parentCategoryId ?? category?.ParentCategoryId,
  description: category?.description ?? category?.Description,
  imageUrl: category?.imageUrl ?? category?.ImageUrl,
  isActive: category?.isActive ?? category?.IsActive ?? false,
});

const mapCategoryList = (data: any): Category[] => {
  const items = Array.isArray(data) ? data : data?.items ?? data?.Items ?? [];
  return Array.isArray(items) ? items.map(mapCategory) : [];
};

export const fetchCategories = async (): Promise<Category[]> => {
  const res = await api.get<ApiResponse<Category[]>>("/categories?pageNumber=1&pageSize=1000");
  return mapCategoryList(unwrapData(res.data));
};

export const fetchAllCategories = async (): Promise<Category[]> => {
  const res = await api.get<ApiResponse<Category[]>>("/categories?pageNumber=1&pageSize=1000");
  return mapCategoryList(unwrapData(res.data));
};

export const fetchCategoryById = async (id: number): Promise<Category> => {
  const res = await api.get<ApiResponse<Category>>(`/categories/${id}`);
  const data = unwrapData<Category>(res.data);
  if (!data) throw new Error("Category not found");
  return mapCategory(data);
};

export const fetchCoreCategories = async (): Promise<Category[]> => {
  const res = await api.get<ApiResponse<Category[]>>("/categories/core?pageNumber=1&pageSize=1000");
  return mapCategoryList(unwrapData(res.data));
};

export const fetchCategoryBySlug = async (slug: string): Promise<Category> => {
  const res = await api.get<ApiResponse<Category>>(`/categories/slug/${encodeURIComponent(slug)}`);
  const data = unwrapData<Category>(res.data);
  if (!data) throw new Error("Category not found");
  return mapCategory(data);
};

export const fetchCategoryChildren = async (id: number): Promise<Category[]> => {
  const res = await api.get<ApiResponse<Category[]>>(`/categories/${id}/children`);
  return mapCategoryList(unwrapData(res.data));
};
