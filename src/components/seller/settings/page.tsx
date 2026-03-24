import { useState } from "react";
import { Store, CreditCard, Truck, Bell, Shield, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";
import { Switch } from "../../ui/switch";
import { Separator } from "../../ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../ui/tabs";
import { Badge } from "../../ui/badge";
import { toast } from "sonner";

export function StoreSettings() {
  const [storeName, setStoreName] = useState("My Store");
  const [storeDescription, setStoreDescription] = useState("Welcome to our store! We offer high-quality products at competitive prices.");
  const [email, setEmail] = useState("store@example.com");
  const [phone, setPhone] = useState("+1 (555) 123-4567");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [orderNotifications, setOrderNotifications] = useState(true);
  const [lowStockAlerts, setLowStockAlerts] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);

  const handleSaveSettings = () => {
    toast.success("Settings saved successfully!");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h2>Store Settings</h2><p className="text-muted-foreground">Manage your store configuration and preferences</p></div>
        <Button onClick={handleSaveSettings}><Save className="size-4 mr-2" />Save Changes</Button>
      </div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="payment">Payment</TabsTrigger>
          <TabsTrigger value="shipping">Shipping</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Store className="size-5" />Store Information</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><Label htmlFor="storeName">Store Name</Label><Input id="storeName" value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Enter your store name" /></div>
              <div className="space-y-2"><Label htmlFor="storeDescription">Store Description</Label><Textarea id="storeDescription" value={storeDescription} onChange={(e) => setStoreDescription(e.target.value)} placeholder="Describe your store" rows={4} /></div>
              <Separator />
              <div className="space-y-2"><Label htmlFor="email">Contact Email</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your-email@example.com" /></div>
              <div className="space-y-2"><Label htmlFor="phone">Phone Number</Label><Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (555) 123-4567" /></div>
              <Separator />
              <div className="space-y-2"><Label htmlFor="address">Business Address</Label><Input id="address" placeholder="123 Main Street" /></div>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2"><Label htmlFor="city">City</Label><Input id="city" placeholder="San Francisco" /></div>
                <div className="space-y-2"><Label htmlFor="state">State</Label><Input id="state" placeholder="CA" /></div>
                <div className="space-y-2"><Label htmlFor="zip">ZIP Code</Label><Input id="zip" placeholder="94102" /></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Store Preferences</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Store Visibility</Label><p className="text-sm text-muted-foreground">Make your store visible to customers</p></div><Switch defaultChecked /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Accept New Orders</Label><p className="text-sm text-muted-foreground">Allow customers to place new orders</p></div><Switch defaultChecked /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Vacation Mode</Label><p className="text-sm text-muted-foreground">Temporarily pause your store operations</p></div><Switch /></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payment" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="size-5" />Payment Methods</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>Credit/Debit Cards</Label><p className="text-sm text-muted-foreground">Visa, Mastercard, Amex</p></div><Switch defaultChecked /></div>
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>PayPal</Label><p className="text-sm text-muted-foreground">Accept PayPal payments</p></div><Switch defaultChecked /></div>
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>Bank Transfer</Label><p className="text-sm text-muted-foreground">Direct bank transfers</p></div><Switch /></div>
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>Cash on Delivery</Label><p className="text-sm text-muted-foreground">Pay upon delivery</p></div><Switch /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Bank Account</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><Label htmlFor="bankName">Bank Name</Label><Input id="bankName" placeholder="Enter bank name" /></div>
              <div className="space-y-2"><Label htmlFor="accountNumber">Account Number</Label><Input id="accountNumber" placeholder="Enter account number" type="password" /></div>
              <div className="space-y-2"><Label htmlFor="routingNumber">Routing Number</Label><Input id="routingNumber" placeholder="Enter routing number" /></div>
              <div className="space-y-2"><Label htmlFor="accountHolder">Account Holder Name</Label><Input id="accountHolder" placeholder="Enter account holder name" /></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shipping" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Truck className="size-5" />Shipping Options</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between"><Label>Standard Shipping</Label><Switch defaultChecked /></div>
                <div className="grid md:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="standardPrice">Price</Label><Input id="standardPrice" placeholder="10.00" type="number" /></div><div className="space-y-2"><Label htmlFor="standardDays">Delivery Time (days)</Label><Input id="standardDays" placeholder="5-7" /></div></div>
              </div>
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between"><Label>Express Shipping</Label><Switch /></div>
                <div className="grid md:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="expressPrice">Price</Label><Input id="expressPrice" placeholder="25.00" type="number" /></div><div className="space-y-2"><Label htmlFor="expressDays">Delivery Time (days)</Label><Input id="expressDays" placeholder="2-3" /></div></div>
              </div>
              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between"><Label>Free Shipping</Label><Switch /></div>
                <div className="space-y-2"><Label htmlFor="freeShippingMin">Minimum Order Value</Label><Input id="freeShippingMin" placeholder="100.00" type="number" /></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Shipping Zones</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>Domestic Shipping</Label><p className="text-sm text-muted-foreground">Ship within the country</p></div><Switch defaultChecked /></div>
              <div className="flex items-center justify-between p-4 border rounded-lg"><div className="space-y-0.5"><Label>International Shipping</Label><p className="text-sm text-muted-foreground">Ship to other countries</p></div><Switch /></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-5" />Notification Preferences</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Email Notifications</Label><p className="text-sm text-muted-foreground">Receive notifications via email</p></div><Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>New Order Alerts</Label><p className="text-sm text-muted-foreground">Get notified when you receive new orders</p></div><Switch checked={orderNotifications} onCheckedChange={setOrderNotifications} /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Low Stock Alerts</Label><p className="text-sm text-muted-foreground">Alert when inventory is running low</p></div><Switch checked={lowStockAlerts} onCheckedChange={setLowStockAlerts} /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Marketing Emails</Label><p className="text-sm text-muted-foreground">Receive tips and promotional content</p></div><Switch checked={marketingEmails} onCheckedChange={setMarketingEmails} /></div>
              <Separator />
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Product Reviews</Label><p className="text-sm text-muted-foreground">Get notified about new product reviews</p></div><Switch defaultChecked /></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="size-5" />Security Settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2"><Label htmlFor="currentPassword">Current Password</Label><Input id="currentPassword" type="password" placeholder="Enter current password" /></div>
              <div className="space-y-2"><Label htmlFor="newPassword">New Password</Label><Input id="newPassword" type="password" placeholder="Enter new password" /></div>
              <div className="space-y-2"><Label htmlFor="confirmPassword">Confirm New Password</Label><Input id="confirmPassword" type="password" placeholder="Confirm new password" /></div>
              <Button>Update Password</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Two-Factor Authentication</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between"><div className="space-y-0.5"><Label>Enable 2FA</Label><p className="text-sm text-muted-foreground">Add an extra layer of security to your account</p></div><Switch /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Active Sessions</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 border rounded-lg"><div className="flex items-center justify-between"><div><p>Current Session</p><p className="text-sm text-muted-foreground">Chrome on MacOS</p><p className="text-sm text-muted-foreground">IP: 192.168.1.1</p></div><Badge>Active</Badge></div></div>
              <Button variant="destructive">Sign Out All Other Sessions</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export { StoreSettings as SettingsPage };
