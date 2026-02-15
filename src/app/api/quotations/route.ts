import { NextRequest, NextResponse } from "next/server";
import { getClientSafeSummary } from "@/lib/calculations";
import type { QuotationInput } from "@/types/quotation";

// POST - Calculate quotation summary (without exposing internal pricing)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input: QuotationInput = body.input;

    // Validate required fields
    if (!input.capacityKW || input.capacityKW < 1) {
      return NextResponse.json(
        { error: "Capacity must be at least 1 kW" },
        { status: 400 }
      );
    }

    // Calculate summary using server-side calculations
    // This only returns client-safe values, not internal pricing
    const summary = getClientSafeSummary(input);

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("Calculation error:", error);
    return NextResponse.json(
      { error: "Failed to calculate quotation" },
      { status: 500 }
    );
  }
}

// GET - List quotations (placeholder for Convex integration)
export async function GET() {
  // TODO: Integrate with Convex to fetch quotations
  return NextResponse.json({
    quotations: [],
    message: "Connect to Convex for quotation data",
  });
}
