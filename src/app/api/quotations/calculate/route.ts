import { NextRequest, NextResponse } from "next/server";
import { getClientSafeSummary } from "@/lib/calculations";
import type { QuotationInput } from "@/types/quotation";

/**
 * POST /api/quotations/calculate
 *
 * Securely calculate quotation summary on the server.
 * This endpoint returns ONLY client-safe values - no pricing formulas,
 * interest rates, or internal calculations are exposed.
 *
 * Request body:
 * {
 *   capacityKW: number,
 *   panelWattage: number,
 *   interestModel: "flat" | "reducing",
 *   tenureMonths: number
 * }
 *
 * Response:
 * {
 *   success: true,
 *   summary: {
 *     monthlyEMI: number,
 *     totalPanels: number,
 *     spaceRequired: number,
 *     tenureYears: number,
 *     estimatedSavingsPerMonth: number,
 *     co2SavingsPerYear: number
 *   }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Extract and validate required fields
    const {
      capacityKW,
      panelWattage,
      interestModel,
      tenureMonths,
    } = body;

    // Validate capacity
    if (typeof capacityKW !== "number" || capacityKW < 1 || capacityKW > 10000) {
      return NextResponse.json(
        { error: "Capacity must be between 1 and 10000 kW" },
        { status: 400 }
      );
    }

    // Validate panel wattage
    if (typeof panelWattage !== "number" || ![590, 610].includes(panelWattage)) {
      return NextResponse.json(
        { error: "Panel wattage must be 590 or 610" },
        { status: 400 }
      );
    }

    // Validate interest model
    if (!["flat", "reducing"].includes(interestModel)) {
      return NextResponse.json(
        { error: "Interest model must be 'flat' or 'reducing'" },
        { status: 400 }
      );
    }

    // Validate tenure
    if (typeof tenureMonths !== "number" || ![60, 72, 84].includes(tenureMonths)) {
      return NextResponse.json(
        { error: "Tenure must be 60, 72, or 84 months" },
        { status: 400 }
      );
    }

    // Construct input for server-side calculation
    // We only pass the minimum required fields - other fields from QuotationInput
    // are not needed for the calculation
    const input: QuotationInput = {
      capacityKW,
      panelWattage,
      interestModel,
      tenureMonths,
      // Default values for fields not needed in calculation
      location: "",
      roofType: "RCC",
      includeZeroExport: false,
    };

    // Calculate using server-side function (all pricing is hidden)
    const summary = getClientSafeSummary(input);

    // Add perKWEMI and loanAmount for display (these are derived, not secrets)
    const extendedSummary = {
      ...summary,
      perKWEMI: Math.round(summary.monthlyEMI / capacityKW),
      // Note: We don't expose loanAmount as it reveals pricing structure
    };

    return NextResponse.json({
      success: true,
      summary: extendedSummary,
    });
  } catch (error) {
    console.error("Calculation error:", error);
    return NextResponse.json(
      { error: "Failed to calculate quotation" },
      { status: 500 }
    );
  }
}
