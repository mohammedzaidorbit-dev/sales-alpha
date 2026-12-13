"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  Bell,
  DatabaseBackup,
  Download,
  FileText,
  Receipt,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Store,
  Upload,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Input,
  Select,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";
import { useWorkspaceSession } from "@/components/auth/workspace-session-context";
import { useHasMounted } from "@/hooks/use-has-mounted";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { adminPath,  getIndianStateCode, INDIAN_STATES   } from "@/lib/constants";
import { useDemoStoreVersion } from "@/lib/demo-store";
import {
  exportDemoBackupJson,
  getBusinessProfile,
  getWorkspaceSettings,
  importDemoBackupJson,
  loadSampleDemoData,
  resetDemoWorkspace,
  updateBusinessProfile,
  updateWorkspaceSettings,
} from "@/lib/services/dashboard";
import {
  businessProfileSchema as businessSchema,
  invoiceAlertSettingsSchema as invoiceAlertSchema,
} from "@/lib/validations/entities";
import type { UserRole } from "@/types/database";

export function SettingsWorkspace() {
  const router = useRouter();
  const storeVersion = useDemoStoreVersion();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Business profile state
  const [name, setName] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("Hubli");
  const [stateName, setStateName] = React.useState("Karnataka");
  const [pincode, setPincode] = React.useState("");
  const [gstNumber, setGstNumber] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [currency, setCurrency] = React.useState("INR");
  const [savingBusiness, setSavingBusiness] = React.useState(false);

  // Invoice & Alert settings state
  const [invoicePrefix, setInvoicePrefix] = React.useState("INV");
  const [invoiceFooter, setInvoiceFooter] = React.useState("");
  const [defaultTaxRate, setDefaultTaxRate] = React.useState("18");
  const [defaultReceiptSize, setDefaultReceiptSize] = React.useState<
    "a4" | "thermal"
  >("a4");
  const [lowStockAlertsEnabled, setLowStockAlertsEnabled] = React.useState(true);
  const [defaultReorderLevel, setDefaultReorderLevel] = React.useState("5");
  const [alertEmailRecipients, setAlertEmailRecipients] = React.useState("");
  const [savingPreferences, setSavingPreferences] = React.useState(false);

  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [loadSampleConfirmOpen, setLoadSampleConfirmOpen] = React.useState(false);

  const mounted = useHasMounted();
  const session = useWorkspaceSession();
  const currentRole: UserRole = session.userRole;
  const resolvedStateCode = getIndianStateCode(stateName);

  React.useEffect(() => {
    if (!mounted) return;
    Promise.all([getBusinessProfile(), getWorkspaceSettings()]).then(
      ([business, settings]) => {
        setName(business.name ?? "");
        setOwnerName(business.owner_name ?? "");
        setPhone(business.phone ?? "");
        setEmail(business.email ?? "");
        setAddress(business.address ?? "");
        setCity(business.city ?? "Hubli");
        setStateName(business.state ?? "Karnataka");
        setPincode(business.pincode ?? "");
        setGstNumber(business.gst_number ?? "");
        setLogoUrl(business.logo_url ?? "");
        setCurrency(business.currency || "INR");

        setInvoicePrefix(settings.invoicePrefix || "INV");
        setInvoiceFooter(settings.invoiceFooter || "");
        setDefaultTaxRate(String(settings.defaultTaxRate ?? 18));
        setDefaultReceiptSize(settings.defaultReceiptSize ?? "a4");
        setLowStockAlertsEnabled(Boolean(settings.lowStockAlertsEnabled));
        setDefaultReorderLevel(String(settings.defaultReorderLevel ?? 5));
        setAlertEmailRecipients(settings.alertEmailRecipients || "");
      }
    );
  }, [mounted, storeVersion]);

  const handleSaveBusiness = async (event: React.FormEvent) => {
    event.preventDefault();
    const stateCode = getIndianStateCode(stateName);
    const parsed = businessSchema.safeParse({
      name,
      owner_name: ownerName,
      phone,
      email,
      address,
      city,
      state: stateName,
      state_code: stateCode,
      pincode,
      gst_number: gstNumber.toUpperCase(),
      logo_url: logoUrl,
      currency,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check business profile fields.");
      return;
    }

    setSavingBusiness(true);
    try {
      await updateBusinessProfile({
        name: parsed.data.name,
        owner_name: parsed.data.owner_name || null,
        phone: parsed.data.phone || null,
        email: parsed.data.email || null,
        address: parsed.data.address || null,
        city: parsed.data.city || "Hubli",
        state: parsed.data.state || "Karnataka",
        state_code: stateCode,
        pincode: parsed.data.pincode || null,
        gst_number: parsed.data.gst_number || null,
        logo_url: parsed.data.logo_url || null,
        currency: parsed.data.currency,
      });
      toast.success("Business profile and GST details saved");
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleSavePreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = invoiceAlertSchema.safeParse({
      invoicePrefix,
      invoiceFooter,
      defaultTaxRate,
      defaultReceiptSize,
      lowStockAlertsEnabled,
      defaultReorderLevel,
      alertEmailRecipients,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ?? "Check invoice or alert settings."
      );
      return;
    }

    setSavingPreferences(true);
    try {
      await updateWorkspaceSettings(parsed.data);
      toast.success("Invoice & stock alert settings saved");
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleResetDemo = () => {
    resetDemoWorkspace();
    setResetConfirmOpen(false);
    toast.success("Store reset cleanly to empty auto-parts setup");
  };

  const handleLoadSample = () => {
    loadSampleDemoData();
    setLoadSampleConfirmOpen(false);
    toast.success("Clean auto-parts defaults restored");
  };

  const handleExportJson = () => {
    const json = exportDemoBackupJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `alphastock-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Exported complete AlphaStock JSON backup");
  };

  const handleImportJson = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importDemoBackupJson(text);
      toast.success("Backup restored successfully");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to import JSON backup."
      );
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace & Store Settings"
        description="Configure your Hubli auto-parts shop details, Karnataka GST settings, invoice numbering, alerts, and backups."
        badge={<Badge variant="primary">INR (₹) · Asia/Kolkata</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Business Profile + GST + Invoice & Alert Preferences */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Store className="h-4 w-4 text-indigo-600" />
                Business Profile &amp; GST Configuration
              </CardTitle>
              <CardDescription>
                Printed on tax invoices, thermal bills, and header branding. State defaults to Karnataka (Code 29).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBusiness} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Business Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your car parts store name"
                  />
                  <Input
                    label="Owner Name"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Owner full name"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                  />
                  <Input
                    label="Business Email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="billing@yourstore.in"
                  />
                </div>

                <Input
                  label="Shop / Street Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop No, Road, Market Area"
                />

                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Hubli"
                  />
                  <Select
                    label="State"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    options={INDIAN_STATES.map((s) => ({
                      label: `${s.name} (${s.code})`,
                      value: s.name,
                    }))}
                  />
                  <Input
                    label="PIN Code"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="580020"
                  />
                </div>

                {/* GST Section */}
                <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-4 space-y-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Receipt className="h-4 w-4 text-indigo-600" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        GST &amp; Regional Format
                      </p>
                    </div>
                    <Badge variant="primary">
                      State Code: {resolvedStateCode} ({stateName})
                    </Badge>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Store GSTIN"
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                      placeholder="Leave blank if unregistered (e.g. 29ABCDE1234F1Z5)"
                    />
                    <Select
                      label="Currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      options={[{ label: "Indian Rupee — INR (₹)", value: "INR" }]}
                    />
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Intra-state bills ({stateName}) split GST equally into <strong>CGST + SGST</strong>. Inter-state bills charge <strong>IGST</strong>. Dates use <strong>DD/MM/YYYY</strong> (IST · Asia/Kolkata).
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Logo URL (optional)"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="https://example.com/logo.png"
                    />
                  </div>
                  {logoUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={logoUrl}
                      alt="Business Logo Preview"
                      className="h-10 w-28 rounded-lg border border-slate-200 bg-white object-contain p-1"
                    />
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    isLoading={savingBusiness}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Save Business &amp; GST Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                Invoice &amp; Low-Stock Alert Settings
              </CardTitle>
              <CardDescription>
                Configure invoice prefix, default GST tax rate for new spare parts, receipt layout, and low-stock alert behavior.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePreferences} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    label="Invoice Prefix *"
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                    placeholder="INV"
                    required
                  />
                  <Input
                    label="Default GST Rate (%)"
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={defaultTaxRate}
                    onChange={(e) => setDefaultTaxRate(e.target.value)}
                  />
                  <Select
                    label="Default Receipt Size"
                    value={defaultReceiptSize}
                    onChange={(e) =>
                      setDefaultReceiptSize(e.target.value as "a4" | "thermal")
                    }
                    options={[
                      { label: "A4 Tax Invoice", value: "a4" },
                      { label: "80mm Thermal", value: "thermal" },
                    ]}
                  />
                </div>

                <Input
                  label="Invoice Footer Message"
                  value={invoiceFooter}
                  onChange={(e) => setInvoiceFooter(e.target.value)}
                  placeholder="Thank you for your business!"
                />

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Bell className="h-4 w-4 text-amber-600" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          Low-Stock Alert System
                        </p>
                        <p className="text-xs text-slate-500">
                          Automatically notify when spare part stock drops to or below reorder level.
                        </p>
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lowStockAlertsEnabled}
                        onChange={(e) =>
                          setLowStockAlertsEnabled(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {lowStockAlertsEnabled ? "Enabled" : "Disabled"}
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Default Reorder Level (New Parts)"
                      type="number"
                      min="0"
                      value={defaultReorderLevel}
                      onChange={(e) => setDefaultReorderLevel(e.target.value)}
                    />
                    <Input
                      label="Alert Email Preview Recipient"
                      type="email"
                      value={alertEmailRecipients}
                      onChange={(e) => setAlertEmailRecipients(e.target.value)}
                      placeholder="owner@yourstore.in"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Link
                    href={adminPath("/notifications")}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Preview Owner Email Alert &amp; Feed →
                  </Link>
                  <Button
                    type="submit"
                    isLoading={savingPreferences}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Save Invoice &amp; Alert Settings
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Users/Role Switcher + Demo Data & JSON Backup */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-indigo-600" />
                Workspace Access Role
              </CardTitle>
              <CardDescription>
                Role access is enforced by the backend auth server and cannot be changed locally.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-indigo-500 bg-indigo-50/80 px-3.5 py-2.5 text-sm text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                <div>
                  <p className="font-semibold">{session.userName}</p>
                  <p className="text-xs opacity-80">{ROLE_LABELS[currentRole]}</p>
                </div>
                <Badge variant="primary">Active</Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage staff accounts and role assignments through owner-authenticated controls.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DatabaseBackup className="h-4 w-4 text-indigo-600" />
                JSON Backup &amp; Restore
              </CardTitle>
              <CardDescription>
                Download a complete local snapshot or import an AlphaStock JSON backup.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleExportJson}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Export Backup (.json)
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportJson}
              />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => fileInputRef.current?.click()}
                leftIcon={<Upload className="h-4 w-4" />}
              >
                Import Backup (.json)
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Store Data Controls</CardTitle>
              <CardDescription>
                Clear local transactions or restore default Hubli auto-parts configuration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setLoadSampleConfirmOpen(true)}
                leftIcon={<Sparkles className="h-4 w-4 text-indigo-600" />}
              >
                Restore Store Defaults
              </Button>
              <Button
                variant="outline"
                className="w-full text-rose-600 hover:bg-rose-50"
                onClick={() => setResetConfirmOpen(true)}
                leftIcon={<RotateCcw className="h-4 w-4" />}
              >
                Reset Store Data
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={loadSampleConfirmOpen}
        onClose={() => setLoadSampleConfirmOpen(false)}
        onConfirm={handleLoadSample}
        title="Restore Default Configuration?"
        description="Restores the 14 default car-part categories, Hubli/Karnataka defaults, and clears any transactional records."
        confirmLabel="Restore Defaults"
        variant="primary"
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Store Data?"
        description="Clears all local products, purchases, sales, stock movements, and notifications back to a clean empty workspace."
        confirmLabel="Reset Data"
      />
    </div>
  );
}
