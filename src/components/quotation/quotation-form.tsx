"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatINR, formatNumber } from "@/lib/utils";
import {
  QuotationInput,
  DEFAULT_QUOTATION_INPUT,
  PANEL_OPTIONS,
  INTEREST_MODELS,
  ROOF_TYPES,
  getDefaultTenureYears,
  WARRANTY_TERMS,
} from "@/types/quotation";
import {
  Zap,
  Building2,
  Calculator,
  FileText,
  Loader2,
  MapPin,
  Leaf,
  Info,
  ChevronDown,
  ChevronUp,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

interface QuotationFormProps {
  clients?: Array<{ _id: string; name: string; city?: string }>;
  onSubmit?: (data: QuotationInput, clientId: string) => Promise<void>;
  preSelectedClientId?: string;
  userId?: Id<"users">;
}

interface NewClientFormData {
  name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
}

// Type for the summary returned from the server API
interface CalculationSummary {
  monthlyEMI: number;
  totalPanels: number;
  spaceRequired: number;
  tenureYears: number;
  estimatedSavingsPerMonth: number;
  co2SavingsPerYear: number;
  perKWEMI: number;
}

// Default summary values while loading
const DEFAULT_SUMMARY: CalculationSummary = {
  monthlyEMI: 0,
  totalPanels: 0,
  spaceRequired: 0,
  tenureYears: 7,
  estimatedSavingsPerMonth: 0,
  co2SavingsPerYear: 0,
  perKWEMI: 0,
};

/**
 * Custom hook for debounced API calls to fetch pricing calculations
 * Pricing formulas are kept secure on the server - client only receives results
 */
function useServerCalculation(input: QuotationInput) {
  const [summary, setSummary] = useState<CalculationSummary>(DEFAULT_SUMMARY);
  const [isCalculating, setIsCalculating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchCalculation = useCallback(async (data: QuotationInput) => {
    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller for this request
    abortControllerRef.current = new AbortController();

    setIsCalculating(true);

    try {
      const response = await fetch("/api/quotations/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capacityKW: data.capacityKW,
          panelWattage: data.panelWattage,
          interestModel: data.interestModel,
          tenureMonths: data.tenureMonths,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error("Calculation failed");
      }

      const result = await response.json();
      if (result.success && result.summary) {
        setSummary(result.summary);
      }
    } catch (error) {
      // Ignore abort errors (they're expected when debouncing)
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      console.error("Failed to fetch calculation:", error);
      // Keep previous summary on error
    } finally {
      setIsCalculating(false);
    }
  }, []);

  // Destructure the specific fields we want to react to
  const { capacityKW, panelWattage, interestModel, tenureMonths } = input;

  useEffect(() => {
    // Clear previous timeout
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }

    // Skip if capacity is invalid
    if (capacityKW < 1) {
      return;
    }

    // Debounce API calls by 300ms
    debounceTimeoutRef.current = setTimeout(() => {
      fetchCalculation({
        ...input,
        capacityKW,
        panelWattage,
        interestModel,
        tenureMonths,
      });
    }, 300);

    // Cleanup on unmount or input change
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
    // ESLint note: We intentionally only depend on specific fields that affect calculation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capacityKW, panelWattage, interestModel, tenureMonths, fetchCalculation]);

  // Cleanup abort controller on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return { summary, isCalculating };
}

export function QuotationForm({ clients = [], onSubmit, preSelectedClientId, userId }: QuotationFormProps) {
  const router = useRouter();
  const [formData, setFormData] = useState<QuotationInput>(DEFAULT_QUOTATION_INPUT);
  const [selectedClientId, setSelectedClientId] = useState<string>(preSelectedClientId || "");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New client dialog state
  const [showNewClientDialog, setShowNewClientDialog] = useState(false);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [newClientData, setNewClientData] = useState<NewClientFormData>({
    name: "",
    email: "",
    phone: "",
    company: "",
    city: "",
  });

  const createClient = useMutation(api.clients.create);

  // Auto-update tenure based on capacity
  useEffect(() => {
    const defaultYears = getDefaultTenureYears(formData.capacityKW);
    // Only auto-update if using default interest model
    if (formData.interestModel === "flat") {
      setFormData((prev) => ({ ...prev, tenureMonths: defaultYears * 12 }));
    }
  }, [formData.capacityKW, formData.interestModel]);

  // Fetch calculation from server API with debouncing
  const { summary, isCalculating } = useServerCalculation(formData);

  function updateField<K extends keyof QuotationInput>(key: K, value: QuotationInput[K]) {
    setFormData((prev) => ({ ...prev, [key]: value }));
  }

  function handleClientSelect(value: string) {
    if (value === "new") {
      setShowNewClientDialog(true);
    } else {
      setSelectedClientId(value);
    }
  }

  async function handleCreateClient() {
    if (!newClientData.name.trim()) {
      toast.error("Client name is required");
      return;
    }

    if (!userId) {
      toast.error("Please login first");
      return;
    }

    setIsCreatingClient(true);
    try {
      const newClientId = await createClient({
        name: newClientData.name.trim(),
        email: newClientData.email.trim() || undefined,
        phone: newClientData.phone.trim() || undefined,
        contactPerson: newClientData.company.trim() || undefined,
        city: newClientData.city.trim() || undefined,
        userId,
      });

      toast.success("Client created successfully!");
      setSelectedClientId(newClientId);
      setShowNewClientDialog(false);
      setNewClientData({ name: "", email: "", phone: "", company: "", city: "" });
    } catch (error) {
      console.error(error);
      toast.error("Failed to create client");
    } finally {
      setIsCreatingClient(false);
    }
  }

  async function handleSubmit() {
    if (!selectedClientId) {
      toast.error("Please select a client");
      return;
    }

    if (formData.capacityKW < 1) {
      toast.error("Capacity must be at least 1 kW");
      return;
    }

    setIsSubmitting(true);
    try {
      if (onSubmit) {
        await onSubmit(formData, selectedClientId);
      }
      toast.success("Quotation created successfully!");
      router.push("/quotations");
    } catch (error) {
      toast.error("Failed to create quotation");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <Card className="border-0 shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-sage-600 to-sage-700 px-6 py-5">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">New Solar Quotation</h1>
              <p className="text-sage-100 text-sm mt-0.5">
                BOOT Model - Zero Investment Solar Installation
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Main Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Inputs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client Selection */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-sage-600" />
                <CardTitle className="text-base">Client Details</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Select Client *</Label>
                <Select value={selectedClientId || undefined} onValueChange={handleClientSelect}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Choose a client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new" className="text-sage-600 font-medium">
                      <span className="flex items-center gap-2">
                        <UserPlus className="h-4 w-4" />
                        Add New Client
                      </span>
                    </SelectItem>
                    {clients.map((client) => (
                      <SelectItem key={client._id} value={client._id}>
                        {client.name} {client.city && `(${client.city})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Installation Location</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    value={formData.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="e.g., Hyderabad, Telangana"
                    className="h-11 pl-10"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* System Configuration */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-500" />
                <CardTitle className="text-base">System Configuration</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Capacity */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Required Capacity (kW) *</Label>
                  <Badge variant="secondary" className="font-normal">
                    {isCalculating ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : null}
                    {summary.totalPanels} panels needed
                  </Badge>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    value={formData.capacityKW}
                    onChange={(e) => updateField("capacityKW", parseFloat(e.target.value) || 0)}
                    className="h-12 text-lg font-semibold pr-12"
                    min={1}
                    max={5000}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">
                    kW
                  </span>
                </div>
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <Info className="h-3 w-3" />
                  Tenure auto-set to {getDefaultTenureYears(formData.capacityKW)} years based on capacity
                </p>
              </div>

              {/* Panel Wattage */}
              <div className="space-y-2">
                <Label>Panel Wattage</Label>
                <Select
                  value={formData.panelWattage.toString()}
                  onValueChange={(v) => updateField("panelWattage", parseInt(v))}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PANEL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value.toString()}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Roof Type */}
              <div className="space-y-2">
                <Label>Roof Type</Label>
                <Select
                  value={formData.roofType}
                  onValueChange={(v) => updateField("roofType", v as QuotationInput["roofType"])}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROOF_TYPES.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Zero Export Option */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-gray-50">
                <div className="space-y-0.5">
                  <Label className="font-medium">Include Zero Export Device</Label>
                  <p className="text-xs text-gray-500">
                    Prevents power export to grid during outages
                  </p>
                </div>
                <Switch
                  checked={formData.includeZeroExport}
                  onCheckedChange={(v) => updateField("includeZeroExport", v)}
                />
              </div>

              {formData.includeZeroExport && (
                <div className="space-y-2">
                  <Label>Zero Export Capacity (kW)</Label>
                  <Input
                    type="number"
                    value={formData.zeroExportCapacity || 40}
                    onChange={(e) => updateField("zeroExportCapacity", parseFloat(e.target.value) || 0)}
                    className="h-11"
                    min={10}
                    max={200}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Financial Configuration */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-tan-600" />
                <CardTitle className="text-base">Financial Configuration</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Interest Model */}
              <div className="space-y-2">
                <Label>Interest Model</Label>
                <Select
                  value={formData.interestModel}
                  onValueChange={(v) => {
                    updateField("interestModel", v as QuotationInput["interestModel"]);
                    // Update tenure based on model
                    if (v === "flat") {
                      updateField("tenureMonths", 72);
                    } else {
                      updateField("tenureMonths", 60);
                    }
                  }}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INTEREST_MODELS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Tenure */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Tenure (Months)</Label>
                  <span className="text-sm text-gray-500">
                    {(formData.tenureMonths / 12).toFixed(0)} years
                  </span>
                </div>
                <Select
                  value={formData.tenureMonths.toString()}
                  onValueChange={(v) => updateField("tenureMonths", parseInt(v))}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="60">60 months (5 years)</SelectItem>
                    <SelectItem value="72">72 months (6 years)</SelectItem>
                    <SelectItem value="84">84 months (7 years)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Advanced Options */}
          <Card>
            <CardHeader className="pb-0">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center justify-between w-full"
              >
                <CardTitle className="text-base text-gray-600">Advanced Options</CardTitle>
                {showAdvanced ? (
                  <ChevronUp className="h-5 w-5 text-gray-400" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-gray-400" />
                )}
              </button>
            </CardHeader>
            {showAdvanced && (
              <CardContent className="pt-4 space-y-4">
                <div className="space-y-2">
                  <Label>Notes / Special Requirements</Label>
                  <Textarea
                    value={formData.notes || ""}
                    onChange={(e) => updateField("notes", e.target.value)}
                    placeholder="Any special requirements or notes for this quotation..."
                    rows={3}
                  />
                </div>
              </CardContent>
            )}
          </Card>
        </div>

        {/* Summary Sidebar */}
        <div className="space-y-6">
          {/* Quick Summary */}
          <Card className="sticky top-6">
            <CardHeader className="pb-3 bg-gradient-to-br from-sage-50 to-tan-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Quotation Summary</CardTitle>
                {isCalculating && (
                  <Loader2 className="h-4 w-4 animate-spin text-sage-600" />
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* EMI Highlight */}
              <div className="p-5 text-center border-b">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Monthly EMI</p>
                <p className="text-3xl font-bold text-sage-700 mt-1">
                  {formatINR(summary.monthlyEMI)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  ≈ {formatINR(summary.perKWEMI)}/kW/month
                </p>
              </div>

              {/* Details */}
              <div className="p-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Capacity</span>
                  <span className="font-medium">{formData.capacityKW} kW</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Panels</span>
                  <span className="font-medium">{summary.totalPanels} nos</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Space Required</span>
                  <span className="font-medium">{formatNumber(summary.spaceRequired)} sq.ft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Tenure</span>
                  <span className="font-medium">{formData.tenureMonths / 12} years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Transfer After</span>
                  <span className="font-medium">{summary.tenureYears} years</span>
                </div>

                <hr className="my-3" />

                <div className="flex justify-between text-green-600">
                  <span className="flex items-center gap-1">
                    <Leaf className="h-3 w-3" />
                    Est. Savings/Month
                  </span>
                  <span className="font-medium">{formatINR(summary.estimatedSavingsPerMonth)}</span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span className="flex items-center gap-1">
                    <Leaf className="h-3 w-3" />
                    CO2 Saved/Year
                  </span>
                  <span className="font-medium">{formatNumber(summary.co2SavingsPerYear)} kg</span>
                </div>
              </div>

              {/* Warranty Info */}
              <div className="p-4 bg-gray-50 border-t">
                <p className="text-xs font-medium text-gray-700 mb-2">Warranty & Benefits</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage-500" />
                    {WARRANTY_TERMS.productWarranty}Y Product
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage-500" />
                    {WARRANTY_TERMS.performanceWarranty}Y Performance
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage-500" />
                    {WARRANTY_TERMS.inverterWarranty}Y Inverter
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage-500" />
                    {WARRANTY_TERMS.freeAMC}Y Free AMC
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="p-4 border-t">
                <Button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !selectedClientId}
                  className="w-full h-12 text-base bg-sage-600 hover:bg-sage-700"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <FileText className="h-5 w-5 mr-2" />
                      Create Quotation
                    </>
                  )}
                </Button>
                {!selectedClientId && (
                  <p className="text-xs text-center text-amber-600 mt-2">
                    Please select a client first
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* New Client Dialog */}
      <Dialog open={showNewClientDialog} onOpenChange={setShowNewClientDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-sage-600" />
              Add New Client
            </DialogTitle>
            <DialogDescription>
              Enter the client details below. You can add more information later.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="client-name">Name *</Label>
              <Input
                id="client-name"
                value={newClientData.name}
                onChange={(e) => setNewClientData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Client or company name"
                className="h-10"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client-email">Email</Label>
              <Input
                id="client-email"
                type="email"
                value={newClientData.email}
                onChange={(e) => setNewClientData((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="client@example.com"
                className="h-10"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client-phone">Phone</Label>
              <Input
                id="client-phone"
                type="tel"
                value={newClientData.phone}
                onChange={(e) => setNewClientData((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="h-10"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client-company">Contact Person</Label>
              <Input
                id="client-company"
                value={newClientData.company}
                onChange={(e) => setNewClientData((prev) => ({ ...prev, company: e.target.value }))}
                placeholder="Contact person name"
                className="h-10"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client-city">City</Label>
              <Input
                id="client-city"
                value={newClientData.city}
                onChange={(e) => setNewClientData((prev) => ({ ...prev, city: e.target.value }))}
                placeholder="e.g., Hyderabad"
                className="h-10"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNewClientDialog(false)}
              disabled={isCreatingClient}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleCreateClient}
              disabled={isCreatingClient || !newClientData.name.trim()}
              className="bg-sage-600 hover:bg-sage-700"
            >
              {isCreatingClient ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Add Client"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
