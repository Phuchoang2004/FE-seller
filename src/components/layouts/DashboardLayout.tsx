import { ReactNode, useEffect, useState } from "react";
import { Layout, Menu, Button, theme, Dropdown } from "antd";
import type { MenuProps } from "antd";
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
  LogoutOutlined,
} from "@ant-design/icons";
import { ThemeToggle } from "../shared/components";

// AntD's Sider defaults to `theme="dark"`, which sets the menu items' text
// (and inherited icon) color to a near-white `#fff8`. We override the Sider
// background to the app's `colorBgContainer` (white in light mode), which
// produces white-on-white invisible icons. Reading the `.dark` class from
// <html> lets us pin Sider/Menu to the matching theme so colours line up.
const useIsDarkMode = () => {
  const [isDark, setIsDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark"),
  );
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
};

const { Header, Sider, Content } = Layout;

export type MenuItem = Required<MenuProps>["items"][number];

interface DashboardLayoutProps {
  children: ReactNode;
  menuItems: MenuItem[];
  selectedKey: string;
  onMenuClick: (key: string) => void;
  logo: ReactNode;
  title: string;
  onProfileClick?: () => void;
  onLogout?: () => void;
  headerExtra?: ReactNode;
}

export function DashboardLayout({
  children,
  menuItems,
  selectedKey,
  onMenuClick,
  logo,
  title,
  onProfileClick,
  onLogout,
  headerExtra,
}: DashboardLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { token } = theme.useToken();
  const isDark = useIsDarkMode();
  const siderTheme: "light" | "dark" = isDark ? "dark" : "light";

  const userMenuItems: MenuProps["items"] = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: "Profile",
      onClick: onProfileClick,
    },
    {
      type: "divider",
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Logout",
      danger: true,
      onClick: onLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        theme={siderTheme}
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="lg"
        collapsedWidth={80}
        onBreakpoint={(broken) => setCollapsed(broken)}
        style={{
          background: token.colorBgContainer,
          borderRight: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div
          className="flex items-center gap-2 p-4 h-16 border-b"
          style={{ borderColor: token.colorBorderSecondary }}
        >
          {logo}
          {!collapsed && <span className="font-semibold truncate" style={{ color: token.colorText }}>{title}</span>}
        </div>
        <Menu
          theme={siderTheme}
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => onMenuClick(key)}
          style={{ borderRight: 0, background: token.colorBgContainer }}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            padding: "0 24px",
            background: token.colorBgContainer,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            display: "flex",
            alignItems: "center",
            gap: "16px",
            height: 64,
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          />
          <div className="flex-1" />
          {headerExtra}
          <ThemeToggle />
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={["click"]}>
            <Button type="text" icon={<UserOutlined />}>
              Profile
            </Button>
          </Dropdown>
        </Header>
        <Content
          style={{
            padding: 24,
            overflow: "auto",
            background: token.colorBgLayout,
          }}
        >
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
