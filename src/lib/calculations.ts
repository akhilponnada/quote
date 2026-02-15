/**
 * SERVER-ONLY CALCULATIONS
 *
 * IMPORTANT: This file must NEVER be imported in frontend/client code.
 * All pricing formulas and internal calculations are confidential.
 * Only the calculatedSummary object should be exposed to clients.
 */

import "server-only";

import {
  QuotationInput,
  CalculatedSummary,
  InternalCalculations,
  getDefaultTenureYears
} from "@/types/quotation";

// ============================================
// CONFIDENTIAL PRICING CONSTANTS
// ============================================

const PRICING = {
  // Per kW prices for different interest models
  FLAT_INTEREST: {
    perKWPrice: 41000, // Rs. 41,000 per kW
    annualRate: 10.25, // 10.25% annual
    defaultTenureMonths: 72,
  },
  REDUCING_INTEREST: {
    perKWPrice: 44500, // Rs. 44,500 per kW
    annualRate: 9.0, // 9% annual
    defaultTenureMonths: 60,
  },
  GST_RATE: 8.9, // 8.9% GST

  // Space requirements
  SQFT_PER_KW: 100, // 100 sq.ft per kW

  // Average generation
  UNITS_PER_KW_PER_MONTH: 120, // Approximate units generated per kW per month
  AVG_UNIT_RATE: 8, // Rs. 8 per unit (average DISCOM rate)

  // CO2 savings
  CO2_PER_UNIT: 0.82, // kg CO2 saved per kWh
};

// ============================================
// CALCULATION FUNCTIONS
// ============================================

/**
 * Calculate EMI using PMT formula (reducing balance)
 * PMT = P × r × (1+r)^n / ((1+r)^n - 1)
 */
function calculateReducingEMI(
  principal: number,
  annualRate: number,
  months: number
): number {
  const r = annualRate / 100 / 12; // Monthly rate
  if (r === 0) return principal / months;
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

/**
 * Main calculation function - INTERNAL USE ONLY
 * Returns both internal calculations and client-safe summary
 */
export function calculateQuotation(input: QuotationInput): {
  internal: InternalCalculations;
  summary: CalculatedSummary;
} {
  const isFlat = input.interestModel === "flat";
  const pricing = isFlat ? PRICING.FLAT_INTEREST : PRICING.REDUCING_INTEREST;

  // Calculate number of panels based on panel wattage
  const totalPanels = Math.ceil((input.capacityKW * 1000) / input.panelWattage);

  // Basic cost calculation
  const perKWPrice = pricing.perKWPrice;
  const basicCost = perKWPrice * input.capacityKW;

  // GST calculation
  const gstAmount = basicCost * (PRICING.GST_RATE / 100);
  const loanAmount = basicCost + gstAmount;

  // Interest and EMI calculation
  let monthlyEMI: number;
  let totalInterest: number;
  let totalPayable: number;

  const tenureMonths = input.tenureMonths;
  const tenureYears = tenureMonths / 12;

  if (isFlat) {
    // Flat interest calculation
    totalInterest = loanAmount * (pricing.annualRate / 100) * tenureYears;
    totalPayable = loanAmount + totalInterest;
    monthlyEMI = totalPayable / tenureMonths;
  } else {
    // Reducing balance EMI
    monthlyEMI = calculateReducingEMI(loanAmount, pricing.annualRate, tenureMonths);
    totalPayable = monthlyEMI * tenureMonths;
    totalInterest = totalPayable - loanAmount;
  }

  // Space required
  const spaceRequired = input.capacityKW * PRICING.SQFT_PER_KW;

  // Estimated savings (based on generation)
  const monthlyUnits = input.capacityKW * PRICING.UNITS_PER_KW_PER_MONTH;
  const estimatedSavingsPerMonth = monthlyUnits * PRICING.AVG_UNIT_RATE;

  // CO2 savings per year
  const annualUnits = monthlyUnits * 12;
  const co2SavingsPerYear = annualUnits * PRICING.CO2_PER_UNIT;

  // Get tenure years based on capacity (can be overridden by employee)
  const defaultTenureYears = getDefaultTenureYears(input.capacityKW);

  // Internal calculations (NEVER expose to client)
  const internal: InternalCalculations = {
    perKWPrice,
    basicCost,
    gstAmount,
    gstRate: PRICING.GST_RATE,
    loanAmount,
    interestRate: pricing.annualRate,
    totalInterest,
    totalPayable,
    monthlyEMI,
  };

  // Client-safe summary
  const summary: CalculatedSummary = {
    monthlyEMI: Math.round(monthlyEMI),
    totalPanels,
    spaceRequired,
    tenureYears: defaultTenureYears,
    estimatedSavingsPerMonth: Math.round(estimatedSavingsPerMonth),
    co2SavingsPerYear: Math.round(co2SavingsPerYear),
  };

  return { internal, summary };
}

/**
 * Get only the client-safe summary (for API responses)
 */
export function getClientSafeSummary(input: QuotationInput): CalculatedSummary {
  const { summary } = calculateQuotation(input);
  return summary;
}

/**
 * Calculate detailed BOQ (Bill of Quantities) - for document generation
 */
export function calculateBOQ(input: QuotationInput) {
  const totalPanels = Math.ceil((input.capacityKW * 1000) / input.panelWattage);

  return {
    solarPVModules: {
      description: `Topcon bifacial, framed Saatvik/Emvee/Goldi/Waree panels`,
      specification: `${input.panelWattage}W`,
      quantity: totalPanels,
      unit: "Nos",
    },
    inverter: {
      description: "Grid-tie string inverter (Deye or equivalent)",
      specification: "5kW string inverter",
      quantity: Math.ceil(input.capacityKW / 5),
      unit: "Set",
    },
    mountingStructure: {
      description: "Roof-mounted tilt/mounting rails, clamps, bolts",
      specification: input.roofType === "RCC" ? "Aluminium rails" : "GI Structure",
      quantity: "As required",
      unit: "Meter",
    },
    acdb: {
      description: "MCBs, isolator, surge protection, metering provision",
      quantity: 1,
      unit: "Set",
    },
    dcdb: {
      description: "Combiner boxes with fuses, surge protection, DC isolators",
      quantity: 1,
      unit: "Set",
    },
    dcCables: {
      description: "Solar DC cables (UV resistant), lugs",
      quantity: "As per site",
      unit: "Meter",
    },
    acCables: {
      description: "XLPE/SWA as required for inverter to LT panel",
      quantity: "As per site",
      unit: "Meter",
    },
    earthing: {
      description: "Earth pits, copper conductor/strip, Lightning Arrestor",
      quantity: Math.max(3, Math.ceil(input.capacityKW / 50)),
      unit: "Nos",
    },
    monitoring: {
      description: "Data logger / Wi-Fi gateway + sensors",
      quantity: 1,
      unit: "Set",
    },
    zeroExport: input.includeZeroExport ? {
      description: "Zero Export Device with CT",
      specification: `${input.zeroExportCapacity || 40}kW capacity`,
      quantity: 1,
      unit: "Set",
    } : null,
  };
}

/**
 * Get ROI table data for document
 */
export function getROITableData(input: QuotationInput) {
  const { summary } = calculateQuotation(input);

  return {
    costPerKW: 1000, // Rs. 1000 per kW (EMI per kW)
    totalCapacity: `${input.capacityKW} kW`,
    bootDuration: `${input.tenureMonths} months`,
    avgEMI: `Rs. ${summary.monthlyEMI.toLocaleString("en-IN")}/-`,
    avgSavingsPerMonth: `Rs. ${summary.estimatedSavingsPerMonth.toLocaleString("en-IN")}/- Approx`,
  };
}

/**
 * Format currency in Indian format
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Get pricing tier info (for admin reference only)
 */
export function getPricingTiers() {
  return {
    flat: PRICING.FLAT_INTEREST,
    reducing: PRICING.REDUCING_INTEREST,
    gstRate: PRICING.GST_RATE,
  };
}
