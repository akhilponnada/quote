// Types for Unite Solar Quotation CRM

export interface QuotationInput {
  capacityKW: number;
  panelWattage: number; // 590 or 610 (default 610)
  interestModel: "flat" | "reducing";
  tenureMonths: number; // 60 or 72
  location: string;
  roofType: "RCC" | "Sheet" | "Mixed";
  includeZeroExport: boolean;
  zeroExportCapacity?: number;
  notes?: string;
}

export interface CalculatedSummary {
  monthlyEMI: number;
  totalPanels: number;
  spaceRequired: number; // sq.ft
  tenureYears: number;
  estimatedSavingsPerMonth: number;
  co2SavingsPerYear: number; // kg
}

// INTERNAL ONLY - Never expose to frontend
export interface InternalCalculations {
  perKWPrice: number;
  basicCost: number;
  gstAmount: number;
  gstRate: number;
  loanAmount: number;
  interestRate: number;
  totalInterest: number;
  totalPayable: number;
  monthlyEMI: number;
}

export interface Client {
  _id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstNumber?: string;
  avgMonthlyBill?: number;
  avgUnitsConsumed?: number;
  roofType?: string;
  roofArea?: number;
}

export interface Quotation {
  _id: string;
  quotationNumber: string;
  clientId: string;
  userId: string;
  status: QuotationStatus;
  inputData: QuotationInput;
  calculatedSummary: CalculatedSummary;
  currentVersion: number;
  assignedTo?: string;
  priority?: "low" | "medium" | "high";
  dueDate?: number;
  createdAt: number;
  updatedAt: number;
}

export type QuotationStatus = "draft" | "in_progress" | "in_review" | "completed" | "rejected";

export const QUOTATION_STATUSES: { value: QuotationStatus; label: string; color: string }[] = [
  { value: "draft", label: "Draft", color: "bg-gray-100 text-gray-700" },
  { value: "in_progress", label: "In Progress", color: "bg-amber-100 text-amber-700" },
  { value: "in_review", label: "In Review", color: "bg-blue-100 text-blue-700" },
  { value: "completed", label: "Completed", color: "bg-green-100 text-green-700" },
  { value: "rejected", label: "Rejected", color: "bg-red-100 text-red-700" },
];

// Panel options
export const PANEL_OPTIONS = [
  { value: 610, label: "610W Panel" },
  { value: 590, label: "590W Panel" },
];

// Interest model options
export const INTEREST_MODELS = [
  { value: "flat", label: "Flat Interest (10.25%)" },
  { value: "reducing", label: "Reducing Interest (9%)" },
];

// Tenure based on capacity (editable by employee)
export function getDefaultTenureYears(capacityKW: number): number {
  if (capacityKW < 100) return 7;
  if (capacityKW <= 250) return 6;
  return 5;
}

// Roof type options
export const ROOF_TYPES = [
  { value: "RCC", label: "RCC (Concrete)" },
  { value: "Sheet", label: "Metal Sheet" },
  { value: "Mixed", label: "Mixed" },
];

// Company details for documents
export const COMPANY_INFO = {
  name: "Unite Solar",
  fullName: "UNITE DEVELOPER'S GLOBAL INC",
  tagline: "Empowering Clean Energy Solutions",
  email: "info@unitesolar.in",
  phone: "+91 9667660773",
  website: "www.unitesolar.in",
  addresses: {
    hyderabad: {
      city: "Hyderabad",
      address: "Cyber Gateway, Block C, Wing 2, 3rd Floor, Phase 2, Hitec City",
      state: "Telangana",
      pincode: "500081",
    },
    visakapatnam: {
      city: "Visakapatnam",
      address: "Door # 31/33/115/1/2, Darshan Paradise, Assam Gardens, Neelamma Vepachettu",
      state: "Andhra Pradesh",
      pincode: "530020",
    },
  },
  bank: {
    name: "AXIS BANK",
    accountName: "UNITE DEVELOPER'S GLOBAL INC",
    accountNumber: "925020025300736",
    branch: "JUBILEE HILLS",
    ifsc: "UTIB0000030",
  },
  gst: "36AABCU5042G1ZS",
  ceo: {
    name: "Dr. Ravi Chandra Varma",
    phone: "9969501741",
  },
};

// Warranty terms
export const WARRANTY_TERMS = {
  productWarranty: 12, // years
  performanceWarranty: 30, // years
  inverterWarranty: 10, // years
  serviceWarranty: 5, // years
  freeAMC: 5, // years
  freeInsurance: 5, // years
  freePanelCleaning: 2, // years
  minPerformanceAt25Years: 88, // percentage
};

// Default input values
export const DEFAULT_QUOTATION_INPUT: QuotationInput = {
  capacityKW: 100,
  panelWattage: 610,
  interestModel: "flat",
  tenureMonths: 72,
  location: "Hyderabad, Telangana",
  roofType: "RCC",
  includeZeroExport: false,
  zeroExportCapacity: 0,
  notes: "",
};
