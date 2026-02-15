"use client";

import { useQuery, useMutation } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { QuotationForm } from "@/components/quotation/quotation-form";
import { QuotationInput } from "@/types/quotation";
import { NewQuotationFormSkeleton } from "@/components/ui/skeletons";
import { toast } from "sonner";

export default function NewQuotationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preSelectedClientId = searchParams.get("clientId");
  const { userId } = useCurrentUser();

  const createQuotation = useMutation(api.quotations.create);

  // Fetch real clients from Convex
  const clients = useQuery(
    api.clients.list,
    userId ? { userId } : "skip"
  );

  const handleSubmit = async (data: QuotationInput, clientId: string) => {
    if (clientId === "new") {
      toast.error("Please add a client first from the Clients page");
      router.push("/clients");
      return;
    }

    if (!userId) {
      toast.error("Please login first");
      return;
    }

    try {
      // Calculate summary (same logic as in the form)
      const isFlat = data.interestModel === "flat";
      const perKWPrice = isFlat ? 41000 : 44500;
      const annualRate = isFlat ? 10.25 : 9.0;
      const gstRate = 8.9;

      const totalPanels = Math.ceil((data.capacityKW * 1000) / data.panelWattage);
      const basicCost = perKWPrice * data.capacityKW;
      const gstAmount = basicCost * (gstRate / 100);
      const loanAmount = basicCost + gstAmount;

      let monthlyEMI: number;
      const tenureMonths = data.tenureMonths;
      const tenureYears = tenureMonths / 12;

      if (isFlat) {
        const totalInterest = loanAmount * (annualRate / 100) * tenureYears;
        const totalPayable = loanAmount + totalInterest;
        monthlyEMI = totalPayable / tenureMonths;
      } else {
        const r = annualRate / 100 / 12;
        monthlyEMI = (loanAmount * r * Math.pow(1 + r, tenureMonths)) / (Math.pow(1 + r, tenureMonths) - 1);
      }

      const spaceRequired = data.capacityKW * 100;
      const monthlyUnits = data.capacityKW * 120;
      const estimatedSavingsPerMonth = monthlyUnits * 8;
      const annualUnits = monthlyUnits * 12;
      const co2SavingsPerYear = annualUnits * 0.82;

      const calculatedSummary = {
        monthlyEMI: Math.round(monthlyEMI),
        totalPanels,
        spaceRequired,
        tenureYears: Math.round(tenureYears),
        estimatedSavingsPerMonth: Math.round(estimatedSavingsPerMonth),
        co2SavingsPerYear: Math.round(co2SavingsPerYear),
      };

      await createQuotation({
        clientId: clientId as Id<"clients">,
        userId,
        inputData: {
          capacityKW: data.capacityKW,
          panelWattage: data.panelWattage,
          interestModel: data.interestModel,
          tenureMonths: data.tenureMonths,
          location: data.location,
          roofType: data.roofType,
          includeZeroExport: data.includeZeroExport,
          zeroExportCapacity: data.zeroExportCapacity,
          notes: data.notes,
        },
        calculatedSummary,
      });

      toast.success("Quotation created successfully!");
      router.push("/quotations");
    } catch (error) {
      console.error(error);
      toast.error("Failed to create quotation");
      throw error;
    }
  };

  // Loading state
  if (clients === undefined) {
    return <NewQuotationFormSkeleton />;
  }

  // Transform clients for the form
  const clientsForForm = clients.map((c) => ({
    _id: c._id,
    name: c.name,
    city: c.city,
  }));

  return (
    <div className="animate-fade-in">
      <QuotationForm
        clients={clientsForForm}
        onSubmit={handleSubmit}
        preSelectedClientId={preSelectedClientId || undefined}
        userId={userId || undefined}
      />
    </div>
  );
}
