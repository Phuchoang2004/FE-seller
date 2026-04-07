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
  Row,
  Col,
  Typography,
  Space,
} from "antd";
import {
  DeleteOutlined,
  StarFilled,
  StarOutlined,
  PlusOutlined,
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { Upload, X, Image, Box, Package, Search, Link2, Loader2 } from "lucide-react";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Card, CardContent } from "../../ui/card";
import { toast } from "sonner";
import {
  ProductCreatePayload,
  ProductUpdatePayload,
  ProductSkuCreatePayload,
  deleteSellerProduct,
  fetchSellerProducts,
  fetchAllSellerProducts,
  createSellerProduct,
  updateSellerProduct,
  upsertSellerDefaultSku,
  uploadFile,
  getUploadUrl,
  fetchCategories,
} from "../../../lib/api";
import { useAuth } from "../../../lib/auth-context";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { Badge } from "../../ui/badge";
import { Separator } from "../../ui/separator";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";

const { Title, Text } = Typography;

interface ProductFormData {
  name: string;
  description: string;
  price: number;
  stock: number;
  categoryId: number;
  parentSkuId: number | null;
  skuSuffix: string;
  images: { imageId?: number; url: string; isPrimary: boolean; file?: File }[];
  model3dUrl: string;
  model3dFile?: File;
}

const emptyForm: ProductFormData = {
  name: "",
  description: "",
  price: 0,
  stock: 0,
  categoryId: 0,
  parentSkuId: null,
  skuSuffix: "",
  images: [],
  model3dUrl: "",
};

export function ProductManagement() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState<ProductFormData>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isEditingVariant, setIsEditingVariant] = useState(false); 
  const [hasExisting3DModel, setHasExisting3DModel] = useState(false);
  const [existingImageCount, setExistingImageCount] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);

  // Search and filter state
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | undefined>(undefined);
  const [stockFilter, setStockFilter] = useState<string | undefined>(undefined);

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

  // Fetch all products for parent dropdown (need all default products, not just current page)
  const { data: allProducts = [] } = useQuery({
    queryKey: ["seller-all-products"],
    queryFn: fetchAllSellerProducts,
  });

  const resolveCategoryIdForProduct = (product: { categoryId?: number; categoryName?: string }) => {
    if (product.categoryId && product.categoryId > 0) return product.categoryId;
    if (!product.categoryName) return undefined;
    return categories.find((category) => category.categoryName === product.categoryName)?.categoryId;
  };

  // Client-side filtering
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = searchText
        ? product.name.toLowerCase().includes(searchText.toLowerCase()) ||
          product.sku?.toLowerCase().includes(searchText.toLowerCase())
        : true;
      const productCategoryId = resolveCategoryIdForProduct(product);
      const matchesCategory = categoryFilter ? productCategoryId === categoryFilter : true;
      const matchesStock =
        stockFilter === "in-stock"
          ? product.stock > 10
          : stockFilter === "low-stock"
          ? product.stock > 0 && product.stock <= 10
          : stockFilter === "out-of-stock"
          ? product.stock === 0
          : true;
      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchText, categoryFilter, stockFilter, categories]);

  const categoryOptions = useMemo(() => 
    categories.map((cat) => ({ value: cat.categoryId, label: cat.categoryName })),
    [categories]
  );

  const parentProductOptions = useMemo(() => 
    allProducts
      .filter((p) => {
        if (p.id === editingId) return false;
        const isVariantOfOther = allProducts.some(other => 
          other.id !== p.id && 
          other.sku && 
          p.sku && 
          p.sku.startsWith(other.sku + "-")
        );
        return p.isDefault && !isVariantOfOther;
      })
      .map((p) => ({
        value: p.id,
        label: p.name,
        searchText: `${p.name} ${p.sku || ""} `.toLowerCase(),
        sku: p.sku || "",
      })),
    [allProducts, editingId]
  );

  const selectedParent = useMemo(() => {
    if (!form.parentSkuId) return null;
    return allProducts.find((p) => p.id === form.parentSkuId);
  }, [form.parentSkuId, allProducts]);

  const fullSku = useMemo(() => {
    if (form.parentSkuId && selectedParent?.sku) {
      return form.skuSuffix ? `${selectedParent.sku}-${form.skuSuffix}` : selectedParent.sku;
    }
    return form.skuSuffix;
  }, [form.parentSkuId, form.skuSuffix, selectedParent]);

  const isVariant = form.parentSkuId !== null;

  // Check SKU
  const isSkuDuplicate = useMemo(() => {
    if (!fullSku) return false;
    return allProducts.some((p) => p.id !== editingId && p.sku === fullSku);
  }, [fullSku, allProducts, editingId]);

  const handleTableChange = (pagination: TablePaginationConfig) => {
    setCurrentPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 10);
  };

  const handleSearch = (value: string) => {
    setSearchText(value);
    setCurrentPage(1);
  };

  const handleCategoryFilterChange = (value: number | undefined) => {
    setCategoryFilter(value);
    setCurrentPage(1);
  };

  const handleStockFilterChange = (value: string | undefined) => {
    setStockFilter(value);
    setCurrentPage(1);
  };

  const handleReset = () => {
    setSearchText("");
    setCategoryFilter(undefined);
    setStockFilter(undefined);
    setCurrentPage(1);
  };

  const createMutation = useMutation({
    mutationFn: async (payload: { product: ProductCreatePayload; skuPayload: ProductSkuCreatePayload }) => {
      const product = await createSellerProduct(payload.product);
      try {
        await upsertSellerDefaultSku(product.id, payload.skuPayload);
      } catch (error: any) {
        toast.error(error.response?.data?.message || "Failed to sync SKU");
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
    onError: (error: any) => toast.error(error.response?.data?.message || "Unable to create product"),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { id: number; data: ProductUpdatePayload; skuPayload: ProductSkuCreatePayload }) => {
      const product = await updateSellerProduct(payload.id, payload.data);
      try {
        await upsertSellerDefaultSku(product.id, payload.skuPayload);
      } catch (error: any) {
        toast.error(error.response?.data?.message || "Failed to sync SKU");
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
      toast.success("Product updated");
    },
    onError: (error: any) => toast.error(error.response?.data?.message || "Unable to update product"),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSellerProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      queryClient.invalidateQueries({ queryKey: ["seller-all-products"] });
      toast.success("Product deleted");
    },
    onError: (error: any) => toast.error(error.response?.data?.message || "Unable to delete product"),
  });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setIsEditingVariant(false);
    setHasExisting3DModel(false);
    setExistingImageCount(0);
    setDeletedImageIds([]);
    setActiveTab("basic");
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    
    const validFiles = files.filter(file => {
      if (!allowedTypes.includes(file.type)) {
        toast.error(`"${file.name}" is not a valid image. Only JPEG, PNG, GIF, and WebP are allowed.`);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    setForm((prevForm) => {
      const newImages = validFiles.map((file, index) => ({
        url: URL.createObjectURL(file),
        isPrimary: prevForm.images.length === 0 && index === 0,
        file,
      }));
      return { ...prevForm, images: [...prevForm.images, ...newImages] };
    });
  };

  const removeImage = (index: number) => {
    setForm((prevForm) => {
      const removedImage = prevForm.images[index];
      const newImages = prevForm.images.filter((_, i) => i !== index);
      if (removedImage?.imageId) {
        setDeletedImageIds((prev) => (prev.includes(removedImage.imageId as number) ? prev : [...prev, removedImage.imageId as number]));
      }
      if (prevForm.images[index].isPrimary && newImages.length > 0) {
        newImages[0].isPrimary = true;
      }
      return { ...prevForm, images: newImages };
    });
  };

  const setPrimaryImage = (index: number) => {
    setForm((prevForm) => ({
      ...prevForm,
      images: prevForm.images.map((img, i) => ({ ...img, isPrimary: i === index }))
    }));
  };

  const handleModelSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target) {
      e.target.value = "";
    }
    toast.error("3D model uploads are not supported by the current backend.");
  };

  const removeModel = () => {
    setForm({ ...form, model3dUrl: "", model3dFile: undefined });
    if (modelInputRef.current) modelInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Product name is required"); return; }
    if (form.categoryId === 0) { toast.error("Please select a category"); return; }
    if (!form.skuSuffix.trim()) { toast.error("SKU is required"); return; }
    if (isSkuDuplicate) { toast.error("SKU already exists. Please use a different SKU."); return; }

    const uploadedImages: { id?: number; imageUrl: string; isPrimary: boolean; displayOrder: number; altText: string }[] = [];
    if (form.images.length > 0) {
      try {
        setIsUploading(true);
        for (let i = 0; i < form.images.length; i++) {
          const img = form.images[i];
          let imageUrl = img.url;
          if (img.file) imageUrl = await uploadFile(img.file);
          uploadedImages.push({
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
      } finally { setIsUploading(false); }
    }

    if (form.model3dFile) {
      toast.error("3D model uploads are not supported by the current backend.");
      return;
    }

    const deletedImagesPayload = deletedImageIds.map((id) => ({
      id,
      altText: form.name,
      displayOrder: 0,
      isPrimary: false,
      isDeleted: true,
    }));
    const skuImagesPayload = editingId
      ? [...uploadedImages, ...deletedImagesPayload]
      : uploadedImages.map(({ imageUrl, isPrimary, displayOrder, altText }) => ({
          imageUrl,
          isPrimary,
          displayOrder,
          altText,
        }));

    const primaryImageUrl = uploadedImages.find((img) => img.isPrimary)?.imageUrl || uploadedImages[0]?.imageUrl;
    const skuPayload: ProductSkuCreatePayload = {
      variantAttributes: fullSku ? JSON.stringify({ sellerSku: fullSku }) : "{}",
      price: form.price,
      stock: form.stock,
      isDefault: true,
      imageUrl: primaryImageUrl,
      images: skuImagesPayload.length > 0 ? skuImagesPayload : undefined,
    };

    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        data: {
          name: form.name,
          description: form.description || undefined,
          price: form.price,
          stock: form.stock,
          imageUrl: primaryImageUrl,
          images: uploadedImages.length > 0 ? uploadedImages : undefined,
          categoryIds: form.categoryId ? [form.categoryId] : [],
          brand: fullSku || undefined,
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
          images: uploadedImages.length > 0 ? uploadedImages : undefined,
          categoryIds: form.categoryId ? [form.categoryId] : [],
          brand: fullSku || undefined,
        },
        skuPayload,
      });
    }
  };

  const handleEdit = (id: number) => {
    const product = products.find((p) => p.id === id);
    if (!product) return;
    setEditingId(id);
    
    let parentId: number | null = null;
    let suffix = product.sku || "";
    for (const p of products) {
      if (p.id !== id && p.sku && product.sku?.startsWith(p.sku + "-")) {
        parentId = p.id;
        suffix = product.sku.substring(p.sku.length + 1);
        break;
      }
    }
    
    let formImages: { imageId?: number; url: string; isPrimary: boolean; file?: File }[] = [];
    if (product.images && product.images.length > 0) {
      let primaryIndex = -1;
      for (let i = product.images.length - 1; i >= 0; i--) {
        if (product.images[i].isPrimary) {
          primaryIndex = i;
          break;
        }
      }
      const actualPrimaryIndex = primaryIndex >= 0 ? primaryIndex : 0;
      formImages = product.images.map((img, index) => ({ 
        imageId: img.imageId,
        url: getUploadUrl(img.imageUrl), 
        isPrimary: index === actualPrimaryIndex 
      }));
    } else if (product.imageUrl) {
      formImages = [{ url: getUploadUrl(product.imageUrl), isPrimary: true }];
    }
    
    setForm({
      name: product.name,
      description: product.description ?? "",
      price: product.price,
      stock: product.stock,
      categoryId: resolveCategoryIdForProduct(product) ?? 0,
      parentSkuId: parentId,
      skuSuffix: suffix,
      images: formImages,
      model3dUrl: "",
    });
    setIsEditingVariant(parentId !== null);
    setHasExisting3DModel(false);
    setExistingImageCount(formImages.length); 
    setDeletedImageIds([]);
    setActiveTab("basic");
    setIsModalOpen(true);
  };

  const getCategoryName = (categoryId: number) => {
    console.log(existingImageCount)
    const category = categories.find((c) => c.categoryId === categoryId);
    return category?.categoryName || `Category ${categoryId}`;
  };

  const getProductCategoryLabel = (product: { categoryId?: number; categoryName?: string }) => {
    const resolvedCategoryId = resolveCategoryIdForProduct(product);
    if (resolvedCategoryId) return getCategoryName(resolvedCategoryId);
    return product.categoryName || "Uncategorized";
  };

  // Table columns definition
  const columns: ColumnsType<typeof products[0]> = [
    {
      title: "Image",
      key: "image",
      width: 80,
      render: (_, record) =>
        record.imageUrl ? (
          <img
            src={getUploadUrl(record.imageUrl)}
            alt={record.name}
            style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 4 }}
          />
        ) : (
          <div
            style={{
              width: 48,
              height: 48,
              background: "#f0f0f0",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Image className="size-5" style={{ color: "#999" }} />
          </div>
        ),
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (name: string) => <Text strong>{name}</Text>,
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: "SKU",
      dataIndex: "sku",
      key: "sku",
      render: (sku: string) => (
        <code style={{ fontSize: 12, background: "#f5f5f5", padding: "2px 6px", borderRadius: 4 }}>
          {sku || "-"}
        </code>
      ),
    },
    {
      title: "Category",
      dataIndex: "categoryName",
      key: "category",
      render: (_: string, record) => <Tag>{getProductCategoryLabel(record)}</Tag>,
    },
    {
      title: "Price",
      dataIndex: "price",
      key: "price",
      render: (price: number) => `$${price.toFixed(2)}`,
      sorter: (a, b) => a.price - b.price,
    },
    {
      title: "Stock",
      dataIndex: "stock",
      key: "stock",
      render: (stock: number) => (
        <Tag color={stock > 10 ? "green" : stock > 0 ? "orange" : "red"}>
          {stock} units
        </Tag>
      ),
      sorter: (a, b) => a.stock - b.stock,
    },
    {
      title: "Actions",
      key: "actions",
      align: "right",
      width: 100,
      render: (_, record) => (
        <Space>
          <AntButton
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record.id)}
          />
          <Popconfirm
            title="Delete product"
            description="Are you sure?"
            onConfirm={() => deleteMutation.mutate(record.id)}
            okText="Yes"
            cancelText="No"
            okButtonProps={{ danger: true }}
          >
            <AntButton type="text" danger icon={<DeleteOutlined />} />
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
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Title level={2} style={{ margin: 0 }}>Product Management</Title>
          <Text type="secondary">Manage your store products</Text>
        </Col>
        <Col>
          <AntButton type="primary" icon={<PlusOutlined />} onClick={() => { resetForm(); setIsModalOpen(true); }}>
            New Product
          </AntButton>
        </Col>
      </Row>

      <AntCard>
        {/* Search and Filter Section */}
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col flex="auto">
            <AntInput.Search
              placeholder="Search by name or SKU..."
              allowClear
              enterButton={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={handleSearch}
            />
          </Col>
          <Col flex="180px">
            <AntSelect
              placeholder="Filter by category"
              allowClear
              style={{ width: "100%" }}
              value={categoryFilter}
              onChange={handleCategoryFilterChange}
              options={categoryOptions}
            />
          </Col>
          <Col flex="180px">
            <AntSelect
              placeholder="Filter by stock"
              allowClear
              style={{ width: "100%" }}
              value={stockFilter}
              onChange={handleStockFilterChange}
              options={[
                { value: "in-stock", label: "In Stock (>10)" },
                { value: "low-stock", label: "Low Stock (1-10)" },
                { value: "out-of-stock", label: "Out of Stock" },
              ]}
            />
          </Col>
          <Col flex="none">
            <Space>
              <AntButton icon={<ReloadOutlined />} onClick={handleReset}>
                Reset
              </AntButton>
              <AntButton onClick={() => refetch()}>
                Refresh
              </AntButton>
            </Space>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={filteredProducts}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: searchText || categoryFilter || stockFilter ? filteredProducts.length : totalCount,
            showSizeChanger: true,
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

      <Modal
        title={editingId ? "Edit Product" : "Create Product"}
        open={isModalOpen}
        onCancel={() => { setIsModalOpen(false); resetForm(); }}
        footer={null}
        width={1000}
        destroyOnClose
      >
        <form onSubmit={handleSubmit}>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="images">Images</TabsTrigger>
              <TabsTrigger value="sku">SKU</TabsTrigger>
              <TabsTrigger value="3d">3D Model</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="name">Product Name *</Label>
                <Input id="name" placeholder="e.g. Wireless Headphones Pro" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" placeholder="Describe your product..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Category *</Label>
                <AntSelect
                  showSearch
                  placeholder="Select a category"
                  value={form.categoryId > 0 ? form.categoryId : undefined}
                  onChange={(value) => setForm({ ...form, categoryId: value })}
                  options={categoryOptions}
                  filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                  style={{ width: "100%" }}
                  size="large"
                  suffixIcon={<Search className="size-4 text-muted-foreground" />}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Price ($) *</Label>
                  <Input id="price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stock">Stock *</Label>
                  <Input id="stock" type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} required />
                </div>
              </div>
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground"><strong>Seller:</strong> {user?.firstName} {user?.lastName}</p>
              </div>
            </TabsContent>

            <TabsContent value="images" className="space-y-4 mt-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Product Images</Label>
                  <p className="text-sm text-muted-foreground">Upload multiple images. Click to set primary.</p>
                </div>
                <Button type="button" variant="outline" onClick={() => imageInputRef.current?.click()}>
                  <Upload className="size-4 mr-2" />Add Images
                </Button>
              </div>
              <input ref={imageInputRef} type="file" accept=".jpg,.jpeg,.png,.gif,.webp" multiple onChange={handleImageSelect} className="hidden" />
              {form.images.length > 0 ? (
                <div className="grid grid-cols-4 gap-1">
                  {form.images.map((img, index) => (
                    <AntCard key={index} size="small" className={`overflow-hidden ${img.isPrimary ? "ring-2 ring-primary shadow-lg" : ""}`} styles={{ body: { padding: 0 } }}
                      cover={<AntImage src={img.url} alt={`Product ${index + 1}`} style={{ height: 160, width: "100%", objectFit: "cover" }} preview={{ mask: "Preview" }} />}
                      actions={[
                        <AntButton key="primary" type="text" icon={img.isPrimary ? <StarFilled style={{ color: "#faad14" }} /> : <StarOutlined />} onClick={() => setPrimaryImage(index)} style={{ width: "100%" }}>{img.isPrimary ? "Primary" : "Set Primary"}</AntButton>,
                        <AntButton key="delete" type="text" danger icon={<DeleteOutlined />} onClick={(e) => { e.preventDefault(); removeImage(index); }} style={{ width: "100%" }}>Remove</AntButton>,
                      ]}
                    />
                  ))}
                </div>
              ) : (
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Image className="size-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-muted-foreground">No images uploaded yet</p>
                  <Button type="button" variant="link" onClick={() => imageInputRef.current?.click()}>Click to upload</Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="sku" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Parent Product (optional - makes this a variant)</Label>
                <AntSelect
                  showSearch allowClear={!isEditingVariant}
                  disabled={isEditingVariant}
                  placeholder="Search default products by name or SKU..."
                  value={form.parentSkuId ?? undefined}
                  onChange={(value) => setForm({ ...form, parentSkuId: value ?? null })}
                  options={parentProductOptions}
                  filterOption={(input, option) => {
                    const opt = parentProductOptions.find((o) => o.value === option?.value);
                    return opt?.searchText.includes(input.toLowerCase()) ?? false;
                  }}
                  optionRender={(option) => {
                    const opt = parentProductOptions.find((o) => o.value === option.value);
                    return (<div className="flex items-center justify-between py-1"><span>{opt?.label}</span>{opt?.sku && <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded ml-2">{opt.sku}</code>}</div>);
                  }}
                  style={{ width: "100%" }}
                  size="large"
                  suffixIcon={<Search className="size-4 text-muted-foreground" />}
                />
                <p className="text-xs text-muted-foreground">
                  {isEditingVariant
                    ? "This product is already a variant. Parent cannot be changed."
                    : isVariant 
                      ? "This product will be a variant (not default)" 
                      : "Leave empty to create a default product. Only default products can be selected as parents."}
                </p>
              </div>
              {isVariant && selectedParent && (
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg">
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <Link2 className="size-4" />
                    <span className="text-sm font-medium">Variant of "{selectedParent.name}"</span>
                  </div>
                  <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">Parent SKU: <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">{selectedParent.sku}</code></p>
                </div>
              )}
              {!isVariant && (
                <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-lg">
                  <div className="flex items-center gap-2 text-green-800 dark:text-green-200">
                    <Package className="size-4" />
                    <span className="text-sm font-medium">Default Product</span>
                  </div>
                  <p className="text-xs text-green-600 dark:text-green-300 mt-1">This product can have variants. Other products can use this as their parent.</p>
                </div>
              )}
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="skuSuffix">{isVariant ? "Variant SKU Suffix *" : "Product SKU *"}</Label>
                {isVariant && selectedParent?.sku ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-shrink-0 px-3 py-2 bg-muted rounded-l-md border border-r-0 text-sm font-mono">{selectedParent.sku}-</div>
                    <Input id="skuSuffix" placeholder="e.g. RED-M (required)" value={form.skuSuffix} onChange={(e) => setForm({ ...form, skuSuffix: e.target.value.toUpperCase() })} className="rounded-l-none font-mono" required />
                  </div>
                ) : (
                  <Input id="skuSuffix" placeholder="e.g. SHIRT-001 (required)" value={form.skuSuffix} onChange={(e) => setForm({ ...form, skuSuffix: e.target.value.toUpperCase() })} className="font-mono" required />
                )}
                <p className="text-xs text-muted-foreground">{isVariant ? "Enter variant identifier (required)" : "Enter a unique SKU (required)"}</p>
              </div>
              {fullSku && (
                <div className={`p-4 rounded-lg border ${isSkuDuplicate ? "bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800" : "bg-muted/50"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Full SKU:</span>
                    <code className={`text-lg font-mono font-semibold px-3 py-1 rounded border ${isSkuDuplicate ? "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 border-red-300" : "bg-background"}`}>{fullSku}</code>
                  </div>
                  {isSkuDuplicate && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-2">⚠️ This SKU already exists. Please use a different SKU.</p>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="3d" className="space-y-4 mt-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>3D Model (GLTF/GLB)</Label>
                  <p className="text-sm text-muted-foreground">
                    3D model uploads are currently unavailable because the backend upload endpoint only accepts images.
                  </p>
                </div>
                <Button type="button" variant="outline" disabled>
                  <Box className="size-4 mr-2" />Upload Model
                </Button>
              </div>
              <input ref={modelInputRef} type="file" accept=".gltf,.glb" onChange={handleModelSelect} className="hidden" />
              {form.model3dUrl ? (
                <div className="border rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-12 bg-primary/10 rounded-lg flex items-center justify-center"><Box className="size-6 text-primary" /></div>
                      <div>
                        <p className="font-medium">3D Model {hasExisting3DModel ? "(Existing)" : "Uploaded"}</p>
                        <p className="text-sm text-muted-foreground">{form.model3dFile?.name || "Model file"}</p>
                      </div>
                    </div>
                    {!hasExisting3DModel && (
                      <Button type="button" variant="ghost" size="sm" onClick={removeModel}><X className="size-4" /></Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Box className="size-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-muted-foreground">No 3D model uploaded</p>
                  <p className="text-sm text-muted-foreground mb-3">Backend support for GLTF and GLB uploads is not available yet.</p>
                </div>
              )}
            </TabsContent>
          </Tabs>

          <Separator className="my-4" />
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" onClick={() => { setIsModalOpen(false); resetForm(); }}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending || isUploading || isSkuDuplicate}>
              {(createMutation.isPending || updateMutation.isPending || isUploading) && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isUploading ? "Uploading..." : editingId ? "Update Product" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export { ProductManagement as ProductsPage };
