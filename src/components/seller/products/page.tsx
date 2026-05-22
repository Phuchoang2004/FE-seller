import { useState, useRef, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Modal,
  Select as AntSelect,
  Image as AntImage,
  Card as AntCard,
  Button as AntButton,
  Popconfirm,
  Table,
  Tag,
  Input as AntInput,
  InputNumber,
  Row,
  Col,
  Typography,
  Space,
  Divider,
  Empty,
  Spin,
} from "antd";
import {
  DeleteOutlined,
  StarFilled,
  StarOutlined,
  PlusOutlined,
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  BranchesOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import { Upload, Image as ImageIcon, Package, Search, Loader2 } from "lucide-react";
import { Button } from "../../ui/button";
import { Card, CardContent } from "../../ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { toast } from "sonner";
import {
  ProductCreatePayload,
  ProductUpdatePayload,
  ProductSkuCreatePayload,
  ProductSkuUpdatePayload,
  ProductSku,
  deleteSellerProduct,
  restoreSellerProduct,
  fetchSellerProducts,
  fetchAllSellerProducts,
  createSellerProduct,
  createSellerProductSku,
  updateSellerProduct,
  updateSellerProductSku,
  deleteSellerProductSku,
  restoreSellerProductSku,
  upsertSellerDefaultSku,
  fetchProductSkusByProductId,
  fetchProductById,
  uploadFile,
  getUploadUrl,
  fetchCategories,
} from "../../../lib/api";
import { useAuth } from "../../../lib/auth-context";
import { Badge } from "../../ui/badge";
import { PRODUCT_COLORS, PRODUCT_SIZES, swatchColor, variantLabel } from "../../../lib/productOptions";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";

const { Title, Text } = Typography;

const fmtVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Math.round(n));

const normalizeSkuToken = (value?: string) => {
  const raw = (value || "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return raw || "SKU";
};

interface ImageDraft {
  imageId?: number;
  url: string;
  isPrimary: boolean;
  file?: File;
}

interface ProductFormData {
  name: string;
  description: string;
  price: number;
  stock: number;
  mainCategoryIds: number[];
  subCategoryIds: number[];
  parentSkuId: number | null;
  color: string;
  size: string;
  images: ImageDraft[];
}

const emptyForm: ProductFormData = {
  name: "",
  description: "",
  price: 0,
  stock: 0,
  mainCategoryIds: [],
  subCategoryIds: [],
  parentSkuId: null,
  color: "",
  size: "",
  images: [],
};

interface SkuFormData {
  price: number;
  stock: number;
  color: string;
  size: string;
  images: ImageDraft[];
}

const emptySkuForm: SkuFormData = {
  price: 0,
  stock: 0,
  color: "",
  size: "",
  images: [],
};

export function ProductManagement() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // ---- Product modal state ----
  const [form, setForm] = useState<ProductFormData>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState("basic");
  const imageInputRef = useRef<HTMLInputElement>(null);

  // ---- SKU modal state (edit existing SKU or add variant to product) ----
  const [skuModalOpen, setSkuModalOpen] = useState(false);
  const [skuForm, setSkuForm] = useState<SkuFormData>(emptySkuForm);
  const [editingSku, setEditingSku] = useState<ProductSku | null>(null);
  const [skuTargetProductId, setSkuTargetProductId] = useState<number | null>(null);
  const [skuDeletedImageIds, setSkuDeletedImageIds] = useState<number[]>([]);
  const [isUploadingSku, setIsUploadingSku] = useState(false);
  const skuImageInputRef = useRef<HTMLInputElement>(null);

  // ---- Pagination / table / filters ----
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | undefined>(undefined);
  const [stockFilter, setStockFilter] = useState<string | undefined>(undefined);
  const [productStatusFilter, setProductStatusFilter] = useState<"all" | "active">("all");
  const [expandedKeys, setExpandedKeys] = useState<readonly number[]>([]);

  const { data: productsData, isLoading, error, refetch } = useQuery({
    queryKey: ["seller-products", currentPage, pageSize],
    queryFn: () => fetchSellerProducts({ pageNumber: currentPage, pageSize }),
    retry: false,
  });

  const products = productsData?.items ?? [];
  const totalCount = productsData?.totalCount ?? 0;

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: allProducts = [] } = useQuery({
    queryKey: ["seller-all-products"],
    queryFn: fetchAllSellerProducts,
  });

  // ---- Category helpers ----
  const mainCategories = useMemo(
    () => categories.filter((c) => !c.parentCategoryId),
    [categories],
  );

  const mainCategoryOptions = useMemo(
    () => mainCategories.map((c) => ({ value: c.categoryId, label: c.categoryName })),
    [mainCategories],
  );

  const filteredSubCategoryOptions = useMemo(() => {
    if (form.mainCategoryIds.length === 0) return [];
    return categories
      .filter((c) => c.parentCategoryId && form.mainCategoryIds.includes(c.parentCategoryId))
      .map((c) => ({
        value: c.categoryId,
        label: c.categoryName,
        parent: categories.find((x) => x.categoryId === c.parentCategoryId)?.categoryName,
      }));
  }, [categories, form.mainCategoryIds]);

  const resolveMainCategoryIdForProduct = (product: { categoryId?: number; categoryIds?: number[]; categoryName?: string }) => {
    const ids = product.categoryIds ?? (product.categoryId ? [product.categoryId] : []);
    for (const id of ids) {
      const cat = categories.find((c) => c.categoryId === id);
      if (!cat) continue;
      if (!cat.parentCategoryId) return cat.categoryId;
      return cat.parentCategoryId;
    }
    if (product.categoryName) {
      const byName = categories.find((c) => c.categoryName === product.categoryName);
      if (byName) return byName.parentCategoryId ?? byName.categoryId;
    }
    return undefined;
  };

  // ---- Filtering ----
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = searchText
        ? product.name.toLowerCase().includes(searchText.toLowerCase()) ||
          product.sku?.toLowerCase().includes(searchText.toLowerCase())
        : true;
      const productMainCategoryId = resolveMainCategoryIdForProduct(product);
      const matchesCategory = categoryFilter ? productMainCategoryId === categoryFilter : true;
      const matchesStock =
        stockFilter === "in-stock"
          ? product.stock > 10
          : stockFilter === "low-stock"
          ? product.stock > 0 && product.stock <= 10
          : stockFilter === "out-of-stock"
          ? product.stock === 0
          : true;
      const matchesStatus = productStatusFilter === "active" ? !product.isSuspended : true;
      return matchesSearch && matchesCategory && matchesStock && matchesStatus;
    });
  }, [products, searchText, categoryFilter, stockFilter, productStatusFilter, categories]);

  const selectedParent = useMemo(() => {
    if (!form.parentSkuId) return null;
    return allProducts.find((p) => p.id === form.parentSkuId);
  }, [form.parentSkuId, allProducts]);

  const isVariant = form.parentSkuId !== null;

  const skuPreview = useMemo(() => {
    if (isVariant && selectedParent?.sku) {
      return `${normalizeSkuToken(selectedParent.sku)}-AUTO`;
    }
    return `${normalizeSkuToken(form.name)}-AUTO`;
  }, [form.name, isVariant, selectedParent]);

  // ---- Handlers ----
  const handleTableChange = (pagination: TablePaginationConfig) => {
    setCurrentPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 10);
  };

  const handleReset = () => {
    setSearchText("");
    setCategoryFilter(undefined);
    setStockFilter(undefined);
    setProductStatusFilter("all");
    setCurrentPage(1);
  };

  // ---- Mutations (product) ----
  const createMutation = useMutation({
    mutationFn: async (payload: { product: ProductCreatePayload; skuPayload: ProductSkuCreatePayload }) => {
      const product = await createSellerProduct(payload.product);
      try {
        await upsertSellerDefaultSku(product.id, payload.skuPayload);
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Failed to sync SKU");
      }
      return product;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["seller-products"], refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: ["seller-all-products"], refetchType: "active" }),
      ]);
      resetForm();
      setIsModalOpen(false);
      toast.success("Product created");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to create product"),
  });

  const createVariantSkuMutation = useMutation({
    mutationFn: async (payload: { productId: number; skuPayload: ProductSkuCreatePayload }) => {
      return createSellerProductSku(payload.productId, payload.skuPayload);
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["seller-products"], refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: ["seller-all-products"], refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: ["product-skus", variables.productId] }),
      ]);
      resetForm();
      setIsModalOpen(false);
      toast.success("SKU variant created");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to create SKU variant"),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: number; data: ProductUpdatePayload; skuPayload: ProductSkuCreatePayload }) => {
      const product = await updateSellerProduct(payload.id, payload.data);
      try {
        await upsertSellerDefaultSku(product.id, payload.skuPayload);
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Failed to sync SKU");
      }
      return product;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["seller-products"], refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: ["seller-all-products"], refetchType: "active" }),
        queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] }),
      ]);
      resetForm();
      setIsModalOpen(false);
      toast.success("Product updated");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to update product"),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSellerProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["seller-all-products"] });
      toast.success("Product suspended");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to suspend product"),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreSellerProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["seller-all-products"] });
      toast.success("Product restored");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to restore product"),
  });

  // ---- Mutations (SKU) ----
  const updateSkuMutation = useMutation({
    mutationFn: async (payload: { skuId: number; productId: number; data: ProductSkuUpdatePayload }) => {
      return updateSellerProductSku(payload.skuId, payload.data);
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["product-skus", variables.productId] }),
        queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
        queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] }),
      ]);
      toast.success("SKU updated");
      closeSkuModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to update SKU"),
  });

  const deleteSkuMutation = useMutation({
    mutationFn: (payload: { skuId: number; productId: number }) => deleteSellerProductSku(payload.skuId),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["product-skus", variables.productId] }),
        queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
        queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] }),
      ]);
      toast.success("SKU removed");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to remove SKU"),
  });

  const restoreSkuMutation = useMutation({
    mutationFn: (payload: { skuId: number; productId: number }) => restoreSellerProductSku(payload.skuId),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["product-skus", variables.productId] }),
        queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
        queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] }),
      ]);
      toast.success("SKU restored");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to restore SKU"),
  });

  const addVariantSkuMutation = useMutation({
    mutationFn: async (payload: { productId: number; skuPayload: ProductSkuCreatePayload }) => {
      return createSellerProductSku(payload.productId, payload.skuPayload);
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["product-skus", variables.productId] }),
        queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
        queryClient.invalidateQueries({ queryKey: ["seller-skus-inventory"] }),
      ]);
      toast.success("SKU variant added");
      closeSkuModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Unable to add SKU variant"),
  });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setDeletedImageIds([]);
    setActiveTab("basic");
  };

  // ---- Image handling (shared pattern) ----
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    const valid = files.filter((f) => {
      if (!allowed.includes(f.type)) {
        toast.error(`"${f.name}" is not a valid image.`);
        return false;
      }
      return true;
    });
    if (valid.length === 0) return;
    setForm((prev) => {
      const news = valid.map((file, i) => ({
        url: URL.createObjectURL(file),
        isPrimary: prev.images.length === 0 && i === 0,
        file,
      }));
      return { ...prev, images: [...prev.images, ...news] };
    });
    if (e.target) e.target.value = "";
  };

  const removeImage = (index: number) => {
    setForm((prev) => {
      const removed = prev.images[index];
      const next = prev.images.filter((_, i) => i !== index);
      if (removed?.imageId) {
        setDeletedImageIds((ids) => (ids.includes(removed.imageId as number) ? ids : [...ids, removed.imageId as number]));
      }
      if (prev.images[index].isPrimary && next.length > 0) {
        next[0].isPrimary = true;
      }
      return { ...prev, images: next };
    });
  };

  const setPrimaryImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
    }));
  };

  // ---- Submit (create/update product) ----
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isCreatingVariant = !editingId && form.parentSkuId !== null;

    if (!isCreatingVariant && !form.name.trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!isCreatingVariant && form.mainCategoryIds.length === 0) {
      toast.error("Please select at least one main category");
      return;
    }

    // Upload images
    const uploaded: { id?: number; imageUrl: string; isPrimary: boolean; displayOrder: number; altText: string }[] = [];
    if (form.images.length > 0) {
      try {
        setIsUploading(true);
        for (let i = 0; i < form.images.length; i++) {
          const img = form.images[i];
          let imageUrl = img.url;
          if (img.file) imageUrl = await uploadFile(img.file);
          uploaded.push({
            id: img.imageId,
            imageUrl,
            isPrimary: img.isPrimary,
            displayOrder: i + 1,
            altText: form.name,
          });
        }
      } catch {
        toast.error("Failed to upload images");
        setIsUploading(false);
        return;
      } finally {
        setIsUploading(false);
      }
    }

    const deletedPayload = deletedImageIds.map((id) => ({
      id,
      altText: form.name,
      displayOrder: 0,
      isPrimary: false,
      isDeleted: true,
    }));
    const skuImages = editingId
      ? [...uploaded, ...deletedPayload]
      : uploaded.map(({ imageUrl, isPrimary, displayOrder, altText }) => ({
          imageUrl,
          isPrimary,
          displayOrder,
          altText,
        }));
    const primaryImageUrl = uploaded.find((img) => img.isPrimary)?.imageUrl || uploaded[0]?.imageUrl;

    // Flatten all selected categories (mains first to keep primary = first main)
    const categoryIds = [...form.mainCategoryIds, ...form.subCategoryIds];
    // Pick first sub-category name as "brand/collection" fallback for compat
    const firstSubCat = form.subCategoryIds[0]
      ? categories.find((c) => c.categoryId === form.subCategoryIds[0])
      : undefined;

    const skuPayload: ProductSkuCreatePayload = {
      color: form.color || null,
      size: form.size || null,
      price: form.price,
      stock: form.stock,
      isDefault: !isCreatingVariant,
      imageUrl: primaryImageUrl,
      images: skuImages.length > 0 ? skuImages : undefined,
    };

    if (isCreatingVariant && form.parentSkuId) {
      createVariantSkuMutation.mutate({ productId: form.parentSkuId, skuPayload });
      return;
    }

    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        data: {
          name: form.name,
          description: form.description || undefined,
          price: form.price,
          stock: form.stock,
          imageUrl: primaryImageUrl,
          images: uploaded.length > 0 ? uploaded : undefined,
          categoryIds,
          brand: firstSubCat?.categoryName || undefined,
        },
        skuPayload,
      });
    } else {
      createMutation.mutate({
        product: {
          name: form.name,
          description: form.description || undefined,
          price: form.price,
          stock: form.stock,
          imageUrl: primaryImageUrl,
          images: uploaded.length > 0 ? uploaded : undefined,
          categoryIds,
          brand: firstSubCat?.categoryName || undefined,
        },
        skuPayload,
      });
    }
  };

  const handleEdit = async (id: number) => {
    // The list endpoint (ProductSummaryDto) carries no images/skus — fetch the
    // full product so the form pre-loads existing images instead of asking for
    // them to be added again.
    let product = products.find((p) => p.id === id);
    try {
      product = await fetchProductById(id);
    } catch {
      // keep the list summary as a fallback
    }
    if (!product) return;
    setEditingId(id);

    let parentId: number | null = null;
    for (const p of products) {
      if (p.id !== id && p.sku && product.sku?.startsWith(p.sku + "-")) {
        parentId = p.id;
        break;
      }
    }

    let formImages: ImageDraft[] = [];
    if (product.images && product.images.length > 0) {
      let primaryIndex = -1;
      for (let i = product.images.length - 1; i >= 0; i--) {
        if (product.images[i].isPrimary) {
          primaryIndex = i;
          break;
        }
      }
      const actual = primaryIndex >= 0 ? primaryIndex : 0;
      formImages = product.images.map((img, index) => ({
        imageId: img.imageId,
        url: getUploadUrl(img.imageUrl),
        isPrimary: index === actual,
      }));
    } else if (product.imageUrl) {
      formImages = [{ url: getUploadUrl(product.imageUrl), isPrimary: true }];
    }

    // Split product categories into main + sub
    const ids = product.categoryIds && product.categoryIds.length > 0
      ? product.categoryIds
      : product.categoryId
      ? [product.categoryId]
      : [];
    const mains: number[] = [];
    const subs: number[] = [];
    for (const cid of ids) {
      const cat = categories.find((c) => c.categoryId === cid);
      if (!cat) continue;
      if (cat.parentCategoryId) {
        subs.push(cat.categoryId);
        if (!mains.includes(cat.parentCategoryId)) mains.push(cat.parentCategoryId);
      } else {
        if (!mains.includes(cat.categoryId)) mains.push(cat.categoryId);
      }
    }

    // Load default SKU color/size if present
    const defaultSku = product.skus?.find((s) => s.isDefault) ?? product.skus?.[0];

    setForm({
      name: product.name,
      description: product.description ?? "",
      price: product.price,
      stock: product.stock,
      mainCategoryIds: mains,
      subCategoryIds: subs,
      parentSkuId: parentId,
      color: defaultSku?.color ?? "",
      size: defaultSku?.size ?? "",
      images: formImages,
    });
    setDeletedImageIds([]);
    setIsModalOpen(true);
  };

  // ---- SKU modal handlers ----
  const openEditSku = (sku: ProductSku, productId: number) => {
    setEditingSku(sku);
    setSkuTargetProductId(productId);
    setSkuDeletedImageIds([]);
    const imgs: ImageDraft[] = (sku.images ?? []).map((img, index) => ({
      imageId: img.imageId,
      url: getUploadUrl(img.imageUrl),
      isPrimary: img.isPrimary || index === 0,
    }));
    setSkuForm({
      price: sku.price,
      stock: sku.stock,
      color: sku.color ?? "",
      size: sku.size ?? "",
      images: imgs,
    });
    setSkuModalOpen(true);
  };

  const openAddVariant = (productId: number) => {
    setEditingSku(null);
    setSkuTargetProductId(productId);
    setSkuDeletedImageIds([]);
    setSkuForm({ ...emptySkuForm });
    setSkuModalOpen(true);
  };

  const closeSkuModal = () => {
    setSkuModalOpen(false);
    setEditingSku(null);
    setSkuTargetProductId(null);
    setSkuForm(emptySkuForm);
    setSkuDeletedImageIds([]);
  };

  const handleSkuImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    const valid = files.filter((f) => allowed.includes(f.type));
    if (valid.length === 0) return;
    setSkuForm((prev) => {
      const news = valid.map((file, i) => ({
        url: URL.createObjectURL(file),
        isPrimary: prev.images.length === 0 && i === 0,
        file,
      }));
      return { ...prev, images: [...prev.images, ...news] };
    });
    if (e.target) e.target.value = "";
  };

  const removeSkuImage = (index: number) => {
    setSkuForm((prev) => {
      const removed = prev.images[index];
      const next = prev.images.filter((_, i) => i !== index);
      if (removed?.imageId) {
        setSkuDeletedImageIds((ids) =>
          ids.includes(removed.imageId as number) ? ids : [...ids, removed.imageId as number],
        );
      }
      if (prev.images[index].isPrimary && next.length > 0) next[0].isPrimary = true;
      return { ...prev, images: next };
    });
  };

  const setSkuPrimaryImage = (index: number) => {
    setSkuForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
    }));
  };

  const handleSkuSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!skuTargetProductId) return;

    const uploaded: { id?: number; imageUrl: string; isPrimary: boolean; displayOrder: number; altText: string }[] = [];
    if (skuForm.images.length > 0) {
      try {
        setIsUploadingSku(true);
        for (let i = 0; i < skuForm.images.length; i++) {
          const img = skuForm.images[i];
          let imageUrl = img.url;
          if (img.file) imageUrl = await uploadFile(img.file);
          uploaded.push({
            id: img.imageId,
            imageUrl,
            isPrimary: img.isPrimary,
            displayOrder: i + 1,
            altText: variantLabel(skuForm.color, skuForm.size),
          });
        }
      } catch {
        toast.error("Failed to upload images");
        setIsUploadingSku(false);
        return;
      } finally {
        setIsUploadingSku(false);
      }
    }

    const deletedPayload = skuDeletedImageIds.map((id) => ({
      id,
      altText: "",
      displayOrder: 0,
      isPrimary: false,
      isDeleted: true,
    }));
    const skuImages = editingSku
      ? [...uploaded, ...deletedPayload]
      : uploaded.map(({ imageUrl, isPrimary, displayOrder, altText }) => ({
          imageUrl,
          isPrimary,
          displayOrder,
          altText,
        }));
    const primaryImageUrl = uploaded.find((img) => img.isPrimary)?.imageUrl || uploaded[0]?.imageUrl;

    if (editingSku?.skuId) {
      updateSkuMutation.mutate({
        skuId: editingSku.skuId,
        productId: skuTargetProductId,
        data: {
          color: skuForm.color || null,
          size: skuForm.size || null,
          price: skuForm.price,
          stock: skuForm.stock,
          imageUrl: primaryImageUrl,
          images: skuImages.length > 0 ? skuImages : undefined,
        },
      });
    } else {
      addVariantSkuMutation.mutate({
        productId: skuTargetProductId,
        skuPayload: {
          color: skuForm.color || null,
          size: skuForm.size || null,
          price: skuForm.price,
          stock: skuForm.stock,
          isDefault: false,
          imageUrl: primaryImageUrl,
          images: skuImages.length > 0 ? skuImages : undefined,
        },
      });
    }
  };

  // ---- Expanded SKU row component (inline) ----
  const ExpandedSkus = ({ productId }: { productId: number }) => {
    const {
      data: skus = [],
      isLoading: isLoadingSkus,
      isError,
    } = useQuery({
      queryKey: ["product-skus", productId],
      queryFn: () => fetchProductSkusByProductId(productId),
      enabled: expandedKeys.includes(productId),
    });

    if (isLoadingSkus) {
      return (
        <div className="py-4 flex justify-center">
          <Spin size="small" />
        </div>
      );
    }
    if (isError) {
      return <div className="py-3 text-center text-red-500 text-sm">Failed to load SKUs</div>;
    }
    if (skus.length === 0) {
      return (
        <div className="py-3">
          <Empty description="No SKUs yet" />
        </div>
      );
    }

    return (
      <div className="py-2 px-1">
        <div className="flex items-center justify-between mb-2">
          <Space size={6}>
            <BranchesOutlined style={{ color: "#1677ff" }} />
            <Text strong>SKU Variants ({skus.length})</Text>
          </Space>
          <AntButton
            size="small"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openAddVariant(productId)}
          >
            Add Variant
          </AntButton>
        </div>
        <Table<ProductSku>
          size="small"
          rowKey={(r) => r.skuId ?? 0}
          dataSource={skus}
          pagination={false}
          columns={[
            {
              title: "Image",
              key: "image",
              width: 60,
              render: (_, r) => {
                const img = r.images?.find((i) => i.isPrimary) ?? r.images?.[0];
                return img?.imageUrl ? (
                  <img
                    src={getUploadUrl(img.imageUrl)}
                    alt={r.sku}
                    style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 4 }}
                  />
                ) : (
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      background: "#f0f0f0",
                      borderRadius: 4,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ImageIcon className="size-4" style={{ color: "#999" }} />
                  </div>
                );
              },
            },
            {
              title: "Variant",
              key: "variant",
              render: (_, r) => (
                <Space size={4} wrap>
                  {r.isDefault && <Tag color="gold">Default</Tag>}
                  <Text>{variantLabel(r.color, r.size)}</Text>
                </Space>
              ),
            },
            {
              title: "SKU Code",
              key: "sku",
              width: 180,
              render: (_, r) => (
                <code className="bg-muted text-foreground" style={{ fontSize: 11, padding: "2px 6px", borderRadius: 4 }}>
                  {r.sku}
                </code>
              ),
            },
            {
              title: "Price",
              dataIndex: "price",
              key: "price",
              width: 90,
              render: (p: number) => fmtVND(Number(p)),
            },
            {
              title: "Stock",
              dataIndex: "stock",
              key: "stock",
              width: 90,
              render: (s: number) => (
                <Tag color={s > 10 ? "green" : s > 0 ? "orange" : "red"}>{s}</Tag>
              ),
            },
            {
              title: "",
              key: "actions",
              width: 90,
              align: "right",
              render: (_, r) => (
                <Space size={0}>
                  <AntButton
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openEditSku(r, productId)}
                  />
                  {r.isActive === false ? (
                    <AntButton
                      type="text"
                      size="small"
                      icon={<ReloadOutlined />}
                      title="Restore this SKU"
                      onClick={() => r.skuId && restoreSkuMutation.mutate({ skuId: r.skuId, productId })}
                    />
                  ) : (
                    <Popconfirm
                      title="Remove this SKU?"
                      description={r.isDefault ? "Default SKU cannot usually be removed." : "This SKU will be removed."}
                      onConfirm={() => r.skuId && deleteSkuMutation.mutate({ skuId: r.skuId, productId })}
                      okText="Remove"
                      cancelText="Cancel"
                      okButtonProps={{ danger: true }}
                      disabled={r.isDefault}
                    >
                      <AntButton
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        disabled={r.isDefault}
                      />
                    </Popconfirm>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </div>
    );
  };

  // ---- Table columns ----
  const getCategoryName = (categoryId: number) => {
    const category = categories.find((c) => c.categoryId === categoryId);
    return category?.categoryName || `Category ${categoryId}`;
  };

  const getMainCategoryLabel = (product: { categoryId?: number; categoryIds?: number[]; categoryName?: string }) => {
    const mainId = resolveMainCategoryIdForProduct(product);
    if (mainId) return getCategoryName(mainId);
    return "Uncategorized";
  };

  const columns: ColumnsType<(typeof products)[0]> = [
    {
      title: "Image",
      key: "image",
      width: 70,
      render: (_, record) =>
        record.imageUrl ? (
          <img
            src={getUploadUrl(record.imageUrl)}
            alt={record.name}
            style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 4 }}
          />
        ) : (
          <div
            style={{
              width: 44,
              height: 44,
              background: "#f0f0f0",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ImageIcon className="size-5" style={{ color: "#999" }} />
          </div>
        ),
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (name: string, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.variantCount && record.variantCount > 1 ? (
            <Text type="secondary" style={{ fontSize: 11 }}>
              <TagsOutlined /> {record.variantCount} SKUs
            </Text>
          ) : null}
        </Space>
      ),
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: "Default SKU",
      dataIndex: "sku",
      key: "sku",
      width: 180,
      render: (sku: string) => (
        <code className="bg-muted text-foreground" style={{ fontSize: 11, padding: "2px 6px", borderRadius: 4 }}>
          {sku || "-"}
        </code>
      ),
    },
    {
      title: "Category",
      key: "category",
      width: 130,
      render: (_, record) => <Tag>{getMainCategoryLabel(record)}</Tag>,
    },
    {
      title: "Status",
      key: "status",
      width: 130,
      render: (_, record) => {
        if (record.isSuspended) return <Tag color="red">Suspended</Tag>;
        const s = (record.status ?? "active").toLowerCase();
        if (s === "active")   return <Tag color="green">Approved</Tag>;
        if (s === "inactive") return <Tag color="orange">Pending Review</Tag>;
        if (s === "draft")    return <Tag color="gold">Draft</Tag>;
        if (s === "archived") return <Tag>Archived</Tag>;
        return <Tag>{s}</Tag>;
      },
    },
    {
      title: "Price",
      dataIndex: "price",
      key: "price",
      width: 90,
      render: (price: number) => fmtVND(price),
      sorter: (a, b) => a.price - b.price,
    },
    {
      title: "Stock",
      dataIndex: "stock",
      key: "stock",
      width: 100,
      render: (stock: number) => (
        <Tag color={stock > 10 ? "green" : stock > 0 ? "orange" : "red"}>{stock} units</Tag>
      ),
      sorter: (a, b) => a.stock - b.stock,
    },
    {
      title: "Actions",
      key: "actions",
      align: "right",
      width: 150,
      render: (_, record) =>
        record.isSuspended ? (
          <Popconfirm
            title="Restore product"
            description="Restore this product so it becomes active again?"
            onConfirm={() => restoreMutation.mutate(record.id)}
            okText="Restore"
            cancelText="Cancel"
          >
            <AntButton type="text" icon={<ReloadOutlined />} style={{ color: "#52c41a" }}>
              Restore
            </AntButton>
          </Popconfirm>
        ) : (
          <Space size={0}>
            <AntButton
              type="text"
              icon={<PlusOutlined />}
              title="Add variant SKU"
              onClick={() => openAddVariant(record.id)}
            />
            <AntButton
              type="text"
              icon={<EditOutlined />}
              title="Edit product"
              onClick={() => handleEdit(record.id)}
            />
            <Popconfirm
              title="Delete product"
              description="If the product has existing orders, it will be suspended (kept for order history) and you can restore it later. Otherwise it will be permanently deleted."
              onConfirm={() => deleteMutation.mutate(record.id)}
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <AntButton type="text" danger icon={<DeleteOutlined />} title="Delete" />
            </Popconfirm>
          </Space>
        ),
    },
  ];

  const isForbidden = (error as any)?.response?.status === 403;
  if (isForbidden) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <Package className="size-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-bold mb-2">Seller Access Required</h2>
              <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                You need seller permissions to manage products.
              </p>
              <Badge variant="secondary">Current Role: Buyer</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 20 }}>
        <Col>
          <Title level={3} style={{ margin: 0 }}>
            Products & SKUs
          </Title>
          <Text type="secondary">Manage products and their SKU variants</Text>
        </Col>
        <Col>
          <AntButton
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
          >
            New Product
          </AntButton>
        </Col>
      </Row>

      <AntCard styles={{ body: { padding: 16 } }}>
        <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
          <Col flex="auto">
            <AntInput.Search
              placeholder="Search by name or SKU..."
              allowClear
              enterButton={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={(v) => {
                setSearchText(v);
                setCurrentPage(1);
              }}
            />
          </Col>
          <Col flex="180px">
            <AntSelect
              placeholder="Category"
              allowClear
              style={{ width: "100%" }}
              value={categoryFilter}
              onChange={(v) => {
                setCategoryFilter(v);
                setCurrentPage(1);
              }}
              options={mainCategoryOptions}
            />
          </Col>
          <Col flex="170px">
            <AntSelect
              placeholder="Stock"
              allowClear
              style={{ width: "100%" }}
              value={stockFilter}
              onChange={(v) => {
                setStockFilter(v);
                setCurrentPage(1);
              }}
              options={[
                { value: "in-stock", label: "In Stock (>10)" },
                { value: "low-stock", label: "Low (1-10)" },
                { value: "out-of-stock", label: "Out of Stock" },
              ]}
            />
          </Col>
          <Col flex="150px">
            <AntSelect
              placeholder="Status"
              style={{ width: "100%" }}
              value={productStatusFilter}
              onChange={(v) => {
                setProductStatusFilter(v ?? "all");
                setCurrentPage(1);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active only" },
              ]}
            />
          </Col>
          <Col flex="none">
            <Space>
              <AntButton icon={<ReloadOutlined />} onClick={handleReset}>
                Reset
              </AntButton>
              <AntButton onClick={() => refetch()}>Refresh</AntButton>
            </Space>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={filteredProducts}
          rowKey="id"
          loading={isLoading}
          rowClassName={(record) => (record.isSuspended ? "opacity-40" : "")}
          expandable={{
            expandedRowRender: (record) => <ExpandedSkus productId={record.id} />,
            expandedRowKeys: expandedKeys as number[],
            onExpandedRowsChange: (keys) => setExpandedKeys(keys as number[]),
            rowExpandable: () => true,
          }}
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total:
              searchText || categoryFilter || stockFilter || productStatusFilter !== "all"
                ? filteredProducts.length
                : totalCount,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} products`,
            pageSizeOptions: [10, 20, 50, 100],
          }}
          onChange={handleTableChange}
          locale={{
            emptyText: (
              <div style={{ padding: 32, textAlign: "center" }}>
                <Package className="size-12 mx-auto mb-3" style={{ opacity: 0.5 }} />
                <p style={{ color: "#999" }}>No products yet. Create your first one.</p>
              </div>
            ),
          }}
        />
      </AntCard>

      {/* ============== PRODUCT CREATE / EDIT MODAL ============== */}
      <Modal
        title={editingId ? "Edit Product" : isVariant ? "Create SKU Variant" : "Create Product"}
        open={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        footer={null}
        width={960}
        destroyOnClose
      >
        <form onSubmit={handleSubmit}>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-2">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="images">Images</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="mt-4">
              <Space direction="vertical" size={12} style={{ width: "100%" }}>
                <div>
                  <Text strong>
                    Product Name {!isVariant ? <span style={{ color: "#ff4d4f" }}>*</span> : "(optional for variant)"}
                  </Text>
                  <AntInput
                    placeholder="e.g. Wireless Headphones Pro"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required={!isVariant}
                    size="middle"
                  />
                </div>

                <div>
                  <Text strong>Description</Text>
                  <AntInput.TextArea
                    placeholder="Describe your product..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={3}
                  />
                </div>

                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Text strong>
                      Main Categories {!isVariant ? <span style={{ color: "#ff4d4f" }}>*</span> : "(inherits)"}
                    </Text>
                    <AntSelect
                      mode="multiple"
                      allowClear
                      showSearch
                      placeholder="Select one or more"
                      value={form.mainCategoryIds}
                      onChange={(values: number[]) =>
                        setForm((prev) => ({
                          ...prev,
                          mainCategoryIds: values,
                          subCategoryIds: prev.subCategoryIds.filter((sid) => {
                            const cat = categories.find((c) => c.categoryId === sid);
                            return cat?.parentCategoryId && values.includes(cat.parentCategoryId);
                          }),
                        }))
                      }
                      options={mainCategoryOptions}
                      filterOption={(input, option) =>
                        (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())
                      }
                      style={{ width: "100%" }}
                      disabled={isVariant}
                      suffixIcon={<Search className="size-4 text-muted-foreground" />}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <Text strong>Sub-categories</Text>
                    <AntSelect
                      mode="multiple"
                      allowClear
                      showSearch
                      placeholder={
                        form.mainCategoryIds.length > 0
                          ? "Select one or more (optional)"
                          : "Choose main category first"
                      }
                      value={form.subCategoryIds}
                      onChange={(values: number[]) => setForm({ ...form, subCategoryIds: values })}
                      options={filteredSubCategoryOptions}
                      filterOption={(input, option) =>
                        (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())
                      }
                      style={{ width: "100%" }}
                      disabled={isVariant || form.mainCategoryIds.length === 0}
                      optionRender={(option) => {
                        const opt = filteredSubCategoryOptions.find((o) => o.value === option.value);
                        return (
                          <div className="flex items-center justify-between">
                            <span>{opt?.label}</span>
                            {opt?.parent && (
                              <span className="text-xs text-muted-foreground ml-2">{opt.parent}</span>
                            )}
                          </div>
                        );
                      }}
                    />
                  </Col>
                </Row>

                <Row gutter={12}>
                  <Col xs={12} sm={8}>
                    <Text strong>
                      Price (₫) <span style={{ color: "#ff4d4f" }}>*</span>
                    </Text>
                    <InputNumber
                      min={0}
                      step={1000}
                      value={form.price}
                      onChange={(v) => setForm({ ...form, price: Number(v ?? 0) })}
                      style={{ width: "100%" }}
                    />
                  </Col>
                  <Col xs={12} sm={8}>
                    <Text strong>
                      Stock <span style={{ color: "#ff4d4f" }}>*</span>
                    </Text>
                    <InputNumber
                      min={0}
                      step={1}
                      value={form.stock}
                      onChange={(v) => setForm({ ...form, stock: Number(v ?? 0) })}
                      style={{ width: "100%" }}
                    />
                  </Col>
                </Row>

                <Divider style={{ margin: "8px 0" }} orientation="left" orientationMargin={0}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    <BranchesOutlined /> SKU / Variant
                  </Text>
                </Divider>

                <div>
                  <Text strong>Variant</Text>
                  <Text type="secondary" style={{ fontSize: 11, display: "block", marginBottom: 6 }}>
                    Optional. Pick a colour and/or size for this SKU.
                  </Text>
                  <Row gutter={8}>
                    <Col flex="1">
                      <AntSelect
                        allowClear
                        placeholder="Colour"
                        value={form.color || undefined}
                        onChange={(v) => setForm((prev) => ({ ...prev, color: v ?? "" }))}
                        style={{ width: "100%" }}
                        options={PRODUCT_COLORS.map((c) => ({
                          value: c,
                          label: (
                            <Space size={6}>
                              <span
                                style={{
                                  display: "inline-block",
                                  width: 12,
                                  height: 12,
                                  borderRadius: 3,
                                  border: "1px solid #d9d9d9",
                                  background: swatchColor(c),
                                }}
                              />
                              {c}
                            </Space>
                          ),
                        }))}
                      />
                    </Col>
                    <Col flex="1">
                      <AntSelect
                        allowClear
                        placeholder="Size"
                        value={form.size || undefined}
                        onChange={(v) => setForm((prev) => ({ ...prev, size: v ?? "" }))}
                        style={{ width: "100%" }}
                        options={PRODUCT_SIZES.map((s) => ({ value: s, label: s }))}
                      />
                    </Col>
                  </Row>
                </div>

                <div className="p-2 rounded border bg-muted/40">
                  <div className="flex items-center justify-between">
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      SKU preview (auto):
                    </Text>
                    <code style={{ fontSize: 12 }} className="font-mono font-semibold px-2 py-0.5 rounded border bg-background">
                      {skuPreview}
                    </code>
                  </div>
                </div>

                <div className="p-2 bg-muted rounded">
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    <strong>Seller:</strong> {user?.firstName} {user?.lastName}
                  </Text>
                </div>
              </Space>
            </TabsContent>

            <TabsContent value="images" className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Text strong>Product Images</Text>
                  <p className="text-sm text-muted-foreground">
                    Upload multiple images. Click the star to set the primary image.
                  </p>
                </div>
                <Button type="button" variant="outline" onClick={() => imageInputRef.current?.click()}>
                  <Upload className="size-4 mr-2" />
                  Add Images
                </Button>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.gif,.webp"
                multiple
                onChange={handleImageSelect}
                className="hidden"
              />
              {form.images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {form.images.map((img, index) => (
                    <AntCard
                      key={index}
                      size="small"
                      className={`overflow-hidden ${img.isPrimary ? "ring-2 ring-primary shadow-lg" : ""}`}
                      styles={{ body: { padding: 0 } }}
                      cover={
                        <AntImage
                          src={img.url}
                          alt={`Product ${index + 1}`}
                          style={{ height: 160, width: "100%", objectFit: "cover" }}
                          preview={{ mask: "Preview" }}
                        />
                      }
                      actions={[
                        <AntButton
                          key="primary"
                          type="text"
                          icon={
                            img.isPrimary ? (
                              <StarFilled style={{ color: "#faad14" }} />
                            ) : (
                              <StarOutlined />
                            )
                          }
                          onClick={() => setPrimaryImage(index)}
                          style={{ width: "100%" }}
                        >
                          {img.isPrimary ? "Primary" : "Set Primary"}
                        </AntButton>,
                        <AntButton
                          key="delete"
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={(e) => {
                            e.preventDefault();
                            removeImage(index);
                          }}
                          style={{ width: "100%" }}
                        >
                          Remove
                        </AntButton>,
                      ]}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImageIcon className="size-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-muted-foreground">No images uploaded yet</p>
                  <Button
                    type="button"
                    variant="link"
                    onClick={(e) => {
                      e.stopPropagation();
                      imageInputRef.current?.click();
                    }}
                  >
                    Click to upload
                  </Button>
                </div>
              )}
            </TabsContent>
          </Tabs>

          <Divider style={{ margin: "16px 0" }} />
          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setIsModalOpen(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createMutation.isPending ||
                createVariantSkuMutation.isPending ||
                updateMutation.isPending ||
                isUploading
              }
            >
              {(createMutation.isPending ||
                createVariantSkuMutation.isPending ||
                updateMutation.isPending ||
                isUploading) && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isUploading
                ? "Uploading..."
                : editingId
                ? "Update Product"
                : isVariant
                ? "Create SKU Variant"
                : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============== SKU EDIT / ADD VARIANT MODAL ============== */}
      <Modal
        title={editingSku ? "Edit SKU" : "Add SKU Variant"}
        open={skuModalOpen}
        onCancel={closeSkuModal}
        footer={null}
        width={720}
        destroyOnClose
      >
        <form onSubmit={handleSkuSubmit}>
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <Row gutter={12}>
              <Col xs={24} sm={12}>
                <Text strong>
                  Price (₫) <span style={{ color: "#ff4d4f" }}>*</span>
                </Text>
                <InputNumber
                  min={0}
                  step={1000}
                  value={skuForm.price}
                  onChange={(v) => setSkuForm({ ...skuForm, price: Number(v ?? 0) })}
                  style={{ width: "100%" }}
                />
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>
                  Stock <span style={{ color: "#ff4d4f" }}>*</span>
                </Text>
                <InputNumber
                  min={0}
                  step={1}
                  value={skuForm.stock}
                  onChange={(v) => setSkuForm({ ...skuForm, stock: Number(v ?? 0) })}
                  style={{ width: "100%" }}
                />
              </Col>
            </Row>

            <div>
              <Text strong>Variant</Text>
              <Text type="secondary" style={{ fontSize: 11, display: "block", marginBottom: 6 }}>
                Optional. Pick a colour and/or size for this SKU.
              </Text>
              <Row gutter={8}>
                <Col flex="1">
                  <AntSelect
                    allowClear
                    placeholder="Colour"
                    value={skuForm.color || undefined}
                    onChange={(v) => setSkuForm((prev) => ({ ...prev, color: v ?? "" }))}
                    style={{ width: "100%" }}
                    options={PRODUCT_COLORS.map((c) => ({
                      value: c,
                      label: (
                        <Space size={6}>
                          <span
                            style={{
                              display: "inline-block",
                              width: 12,
                              height: 12,
                              borderRadius: 3,
                              border: "1px solid #d9d9d9",
                              background: swatchColor(c),
                            }}
                          />
                          {c}
                        </Space>
                      ),
                    }))}
                  />
                </Col>
                <Col flex="1">
                  <AntSelect
                    allowClear
                    placeholder="Size"
                    value={skuForm.size || undefined}
                    onChange={(v) => setSkuForm((prev) => ({ ...prev, size: v ?? "" }))}
                    style={{ width: "100%" }}
                    options={PRODUCT_SIZES.map((s) => ({ value: s, label: s }))}
                  />
                </Col>
              </Row>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <Text strong>SKU Images</Text>
                <Button type="button" variant="outline" size="sm" onClick={() => skuImageInputRef.current?.click()}>
                  <Upload className="size-4 mr-1" />
                  Add
                </Button>
              </div>
              <input
                ref={skuImageInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.gif,.webp"
                multiple
                onChange={handleSkuImageSelect}
                className="hidden"
              />
              {skuForm.images.length > 0 ? (
                <div className="grid grid-cols-4 gap-2">
                  {skuForm.images.map((img, index) => (
                    <AntCard
                      key={index}
                      size="small"
                      className={`overflow-hidden ${img.isPrimary ? "ring-2 ring-primary" : ""}`}
                      styles={{ body: { padding: 0 } }}
                      cover={
                        <AntImage
                          src={img.url}
                          alt={`SKU ${index + 1}`}
                          style={{ height: 90, width: "100%", objectFit: "cover" }}
                          preview={{ mask: "Preview" }}
                        />
                      }
                      actions={[
                        <AntButton
                          key="primary"
                          type="text"
                          size="small"
                          icon={
                            img.isPrimary ? (
                              <StarFilled style={{ color: "#faad14" }} />
                            ) : (
                              <StarOutlined />
                            )
                          }
                          onClick={() => setSkuPrimaryImage(index)}
                          style={{ width: "100%" }}
                        />,
                        <AntButton
                          key="delete"
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={(e) => {
                            e.preventDefault();
                            removeSkuImage(index);
                          }}
                          style={{ width: "100%" }}
                        />,
                      ]}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className="border-2 border-dashed rounded p-5 text-center cursor-pointer"
                  onClick={() => skuImageInputRef.current?.click()}
                >
                  <ImageIcon className="size-8 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Click to upload</p>
                </div>
              )}
            </div>
          </Space>

          <Divider style={{ margin: "16px 0" }} />
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" onClick={closeSkuModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                updateSkuMutation.isPending || addVariantSkuMutation.isPending || isUploadingSku
              }
            >
              {(updateSkuMutation.isPending || addVariantSkuMutation.isPending || isUploadingSku) && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {isUploadingSku ? "Uploading..." : editingSku ? "Update SKU" : "Add SKU"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export { ProductManagement as ProductsPage };
