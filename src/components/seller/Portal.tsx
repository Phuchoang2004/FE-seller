import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { Store } from "lucide-react";
import {
  DashboardOutlined,
  ShoppingOutlined,
  InboxOutlined,
  FileTextOutlined,
  BarChartOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { DashboardLayout, ProfileLayout } from "../layouts";
import { ProfilePage } from "../shared/pages/profile";
import { ChangePasswordPage } from "../shared/pages/auth/change-password/page";
import { DashboardPage } from "./dashboard";
import { ProductsPage } from "./products";
import { InventoryPage } from "./inventory";
import { OrdersPage } from "./orders";
import { StatisticsPage } from "./statistics";
import { SettingsPage } from "./settings";

interface SellerPortalProps {
  onLogout: () => void;
}

const sellerMenuItems = [
  { key: "dashboard", icon: <DashboardOutlined />, label: "Dashboard" },
  { key: "products", icon: <ShoppingOutlined />, label: "Products" },
  { key: "inventory", icon: <InboxOutlined />, label: "Inventory" },
  { key: "orders", icon: <FileTextOutlined />, label: "Orders" },
  { key: "statistics", icon: <BarChartOutlined />, label: "Statistics" },
  { key: "settings", icon: <SettingOutlined />, label: "Settings" },
];

const SellerLogo = () => (
  // Inline `style` for the gradient because Tailwind v4 doesn't reliably
  // compile `from-emerald-500 to-teal-600` here, leaving a transparent box
  // and an invisible white icon in light mode.
  <div
    className="rounded-lg p-1.5"
    style={{ backgroundImage: "linear-gradient(135deg, #10b981 0%, #0d9488 100%)" }}
  >
    <Store className="size-5 text-white" />
  </div>
);

// Map route paths to menu keys
const getMenuKeyFromPath = (pathname: string): string => {
  const path = pathname.replace(/^\/+/, "") || "dashboard";
  return path;
};

export function SellerPortal({ onLogout }: SellerPortalProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const currentKey = getMenuKeyFromPath(location.pathname);

  const handleMenuClick = (key: string) => {
    if (key === "dashboard") {
      navigate("/");
    } else {
      navigate(`/${key}`);
    }
  };

  const handleNavigate = (page: string) => {
    if (page === "dashboard") {
      navigate("/");
    } else {
      navigate(`/${page}`);
    }
  };

  // Profile page has its own layout
  if (location.pathname === "/profile") {
    return (
      <ProfileLayout
        logo={<SellerLogo />}
        title="Seller Portal"
        onBack={() => navigate("/")}
      >
        <ProfilePage
          onNavigate={handleNavigate}
          onLogout={onLogout}
        />
      </ProfileLayout>
    );
  }

  // Change password page also uses the profile layout so users can navigate
  // back to /profile via the same chrome (and stay logged in).
  if (location.pathname === "/change-password") {
    return (
      <ProfileLayout
        logo={<SellerLogo />}
        title="Seller Portal"
        onBack={() => navigate("/profile")}
      >
        <ChangePasswordPage
          onBack={() => navigate("/profile")}
          onSuccess={() => navigate("/profile")}
        />
      </ProfileLayout>
    );
  }

  return (
    <DashboardLayout
      menuItems={sellerMenuItems}
      selectedKey={currentKey}
      onMenuClick={handleMenuClick}
      logo={<SellerLogo />}
      title="Seller Portal"
      onProfileClick={() => navigate("/profile")}
      onLogout={onLogout}
    >
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/statistics" element={<StatisticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </DashboardLayout>
  );
}
