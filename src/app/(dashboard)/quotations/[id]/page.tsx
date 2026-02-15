"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatINR, formatNumber, formatDate, getInitials, getRelativeTime, formatFileSize } from "@/lib/utils";
import { QUOTATION_STATUSES, WARRANTY_TERMS, QuotationStatus } from "@/types/quotation";
import { QuotationDetailSkeleton } from "@/components/ui/skeletons";
import {
  ArrowLeft,
  Download,
  Edit,
  FileText,
  Loader2,
  MessageSquare,
  Zap,
  Building2,
  CheckCircle,
  Send,
  RefreshCw,
  Leaf,
} from "lucide-react";
import { toast } from "sonner";

function getProgressValue(status: QuotationStatus) {
  switch (status) {
    case "draft":
      return 20;
    case "in_progress":
      return 50;
    case "in_review":
      return 80;
    case "completed":
      return 100;
    case "rejected":
      return 0;
    default:
      return 0;
  }
}

export default function QuotationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [chatMessage, setChatMessage] = useState("");

  const quotationId = params.id as Id<"quotations">;

  const { userId } = useCurrentUser();

  // Fetch quotation from Convex
  const quotation = useQuery(api.quotations.getById, { id: quotationId });

  // Fetch latest file from Convex storage
  const latestFile = useQuery(api.files.getLatestFile, { quotationId });

  const updateStatus = useMutation(api.quotations.updateStatus);
  const startGeneration = useMutation(api.quotations.startGeneration);
  const resetGenerationStatus = useMutation(api.quotations.resetGenerationStatus);

  // Use persisted generation status
  const isGenerating = quotation?.generationStatus === "generating";

  // Check if generation has been stuck for more than 5 minutes
  const isStuckGenerating = isGenerating &&
    quotation?.generationStartedAt &&
    (Date.now() - quotation.generationStartedAt > 5 * 60 * 1000);

  async function handleResetGeneration() {
    try {
      await resetGenerationStatus({ id: quotationId });
      toast.success("Generation status reset");
    } catch (error) {
      toast.error("Failed to reset status");
    }
  }

  async function handleStatusChange(newStatus: string) {
    if (!userId || !quotation) return;

    try {
      await updateStatus({
        id: quotationId,
        status: newStatus,
        userId,
      });
      toast.success(`Status updated to ${newStatus.replace("_", " ")}`);
    } catch (error) {
      toast.error("Failed to update status");
      console.error(error);
    }
  }

  async function handleGenerate() {
    if (!userId || !quotation) return;

    try {
      // Mark as generating in database (persists across refreshes)
      await startGeneration({ id: quotationId });

      const res = await fetch(`/api/quotations/${params.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();

      if (data.success) {
        // The API now handles version creation and completion
        toast.success("Quotation document generated successfully!");
      } else {
        toast.error(data.error || "Failed to generate document");
      }
    } catch (error) {
      toast.error("Failed to generate document");
      console.error(error);
    }
  }

  async function handleDownload(versionId: string) {
    try {
      // Get file info from Convex
      const res = await fetch(`/api/quotations/${quotationId}/download?versionId=${versionId}`);
      if (!res.ok) {
        throw new Error("Download failed");
      }
      const data = await res.json();
      if (data.url) {
        window.open(data.url, "_blank");
      } else {
        toast.error("File not available");
      }
    } catch (error) {
      toast.error("Failed to download file");
      console.error(error);
    }
  }

  // Loading state
  if (quotation === undefined) {
    return <QuotationDetailSkeleton />;
  }

  // Not found state
  if (quotation === null) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <FileText className="h-12 w-12 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Quotation not found</h2>
        <p className="text-gray-500 mb-4">The quotation you are looking for does not exist.</p>
        <Link href="/quotations">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Quotations
          </Button>
        </Link>
      </div>
    );
  }

  const statusInfo = QUOTATION_STATUSES.find((s) => s.value === quotation.status);
  const progress = getProgressValue(quotation.status as QuotationStatus);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">
                {quotation.quotationNumber}
              </h1>
              <Badge className={statusInfo?.color}>
                {statusInfo?.label}
              </Badge>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Created {formatDate(quotation.createdAt)} • Last updated{" "}
              {getRelativeTime(quotation.updatedAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Select value={quotation.status} onValueChange={handleStatusChange}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUOTATION_STATUSES.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
          <Button
            className="bg-sage-600 hover:bg-sage-700"
            onClick={handleGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {quotation.generationProgress || 0}% - {quotation.generationMessage?.slice(0, 20) || "Generating"}...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4 mr-2" />
                Generate DOCX
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client Info */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-sage-600" />
                <CardTitle className="text-base">Client Information</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-4">
                <Avatar className="h-14 w-14 bg-sage-100">
                  <AvatarFallback className="bg-sage-100 text-sage-700 text-lg font-semibold">
                    {getInitials(quotation.client?.name || "UC")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg text-gray-900">
                    {quotation.client?.name || "Unknown Client"}
                  </h3>
                  <p className="text-sm text-gray-500">{quotation.client?.contactPerson || ""}</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    {quotation.client?.email && (
                      <div>
                        <span className="text-gray-500">Email:</span>{" "}
                        <span className="text-gray-900">{quotation.client.email}</span>
                      </div>
                    )}
                    {quotation.client?.phone && (
                      <div>
                        <span className="text-gray-500">Phone:</span>{" "}
                        <span className="text-gray-900">{quotation.client.phone}</span>
                      </div>
                    )}
                    <div className="col-span-2">
                      <span className="text-gray-500">Location:</span>{" "}
                      <span className="text-gray-900">
                        {quotation.inputData.location}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* System Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-500" />
                <CardTitle className="text-base">System Configuration</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 rounded-lg bg-gray-50">
                  <p className="text-xs text-gray-500">Capacity</p>
                  <p className="text-xl font-bold text-gray-900">
                    {quotation.inputData.capacityKW} kW
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-gray-50">
                  <p className="text-xs text-gray-500">Total Panels</p>
                  <p className="text-xl font-bold text-gray-900">
                    {quotation.calculatedSummary.totalPanels}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-gray-50">
                  <p className="text-xs text-gray-500">Panel Size</p>
                  <p className="text-xl font-bold text-gray-900">
                    {quotation.inputData.panelWattage}W
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-gray-50">
                  <p className="text-xs text-gray-500">Roof Type</p>
                  <p className="text-xl font-bold text-gray-900">
                    {quotation.inputData.roofType}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Space Required:</span>{" "}
                  <span className="font-medium">
                    {formatNumber(quotation.calculatedSummary.spaceRequired)} sq.ft
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Interest Model:</span>{" "}
                  <span className="font-medium capitalize">
                    {quotation.inputData.interestModel}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Tenure:</span>{" "}
                  <span className="font-medium">
                    {quotation.inputData.tenureMonths} months
                  </span>
                </div>
                {quotation.inputData.includeZeroExport && (
                  <div className="col-span-2">
                    <span className="text-gray-500">Zero Export:</span>{" "}
                    <span className="font-medium">
                      Yes ({quotation.inputData.zeroExportCapacity} kW)
                    </span>
                  </div>
                )}
              </div>

              {quotation.inputData.notes && (
                <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-xs text-amber-600 font-medium mb-1">Notes</p>
                  <p className="text-sm text-amber-800">{quotation.inputData.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Chat / Edit Widget */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-sage-600" />
                <CardTitle className="text-base">Document Chat</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="min-h-32 p-4 rounded-lg bg-gray-50 mb-4 text-sm text-gray-500 text-center">
                Send messages to modify the generated document
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Type your edit request..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  className="flex-1 h-10 px-4 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500"
                />
                <Button className="bg-sage-600 hover:bg-sage-700">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Financial Summary */}
          <Card>
            <CardHeader className="pb-3 bg-gradient-to-br from-sage-50 to-tan-50">
              <CardTitle className="text-base">Financial Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-5 text-center border-b">
                <p className="text-xs text-gray-500 uppercase tracking-wider">
                  Monthly EMI
                </p>
                <p className="text-3xl font-bold text-sage-700 mt-1">
                  {formatINR(quotation.calculatedSummary.monthlyEMI)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  = {formatINR(Math.round(quotation.calculatedSummary.monthlyEMI / quotation.inputData.capacityKW))}/kW/month
                </p>
              </div>

              <div className="p-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Tenure</span>
                  <span className="font-medium">
                    {quotation.calculatedSummary.tenureYears} years
                  </span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span className="flex items-center gap-1">
                    <Leaf className="h-3 w-3" />
                    Est. Savings/Month
                  </span>
                  <span className="font-medium">
                    {formatINR(quotation.calculatedSummary.estimatedSavingsPerMonth)}
                  </span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span className="flex items-center gap-1">
                    <Leaf className="h-3 w-3" />
                    CO2 Saved/Year
                  </span>
                  <span className="font-medium">
                    {formatNumber(quotation.calculatedSummary.co2SavingsPerYear)} kg
                  </span>
                </div>
              </div>

              <div className="p-4 bg-gray-50 border-t">
                <p className="text-xs font-medium text-gray-700 mb-2">
                  Warranty & Benefits
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1 text-gray-600">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {WARRANTY_TERMS.productWarranty}Y Product
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {WARRANTY_TERMS.performanceWarranty}Y Performance
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {WARRANTY_TERMS.freeAMC}Y Free AMC
                  </div>
                  <div className="flex items-center gap-1 text-gray-600">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {WARRANTY_TERMS.freeInsurance}Y Insurance
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-3">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-gray-500">Completion</span>
                  <span className="font-medium">{progress}%</span>
                </div>
                <Progress
                  value={progress}
                  className="h-2"
                  indicatorClassName="bg-sage-500"
                />
              </div>
            </CardContent>
          </Card>

          {/* Download Section - Prominent */}
          {latestFile && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-800">
                      Document Ready
                    </p>
                    <p className="text-xs text-green-600">
                      {latestFile.fileName} ({formatFileSize(latestFile.fileSize || 0)})
                    </p>
                  </div>
                  <Button
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => latestFile.url && window.open(latestFile.url, "_blank")}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Versions */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Document Versions</CardTitle>
                <Badge variant="outline">v{quotation.currentVersion}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {(quotation.versions || []).length === 0 ? (
                  <div className="p-4 text-center text-gray-400 text-sm">
                    No versions generated yet
                  </div>
                ) : (
                  (quotation.versions || []).map((version) => (
                    <div
                      key={version._id}
                      className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50"
                    >
                      <div className="h-8 w-8 rounded-full bg-sage-100 flex items-center justify-center flex-shrink-0">
                        <FileText className="h-4 w-4 text-sage-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">Version {version.version}</p>
                        <p className="text-xs text-gray-500">{version.changeDescription}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {getRelativeTime(version.generatedAt)}
                          {version.fileSize && ` • ${formatFileSize(version.fileSize)}`}
                        </p>
                      </div>
                      {version.fileId && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleDownload(version._id)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Generation Progress */}
              {isGenerating && (
                <div className="mb-3 p-3 rounded-lg bg-blue-50 border border-blue-200">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-blue-700 font-medium">
                      {quotation.generationMessage || "Generating..."}
                    </span>
                    <span className="text-blue-600 font-bold">
                      {quotation.generationProgress || 0}%
                    </span>
                  </div>
                  <Progress
                    value={quotation.generationProgress || 0}
                    className="h-2"
                    indicatorClassName="bg-blue-500 transition-all duration-500"
                  />
                </div>
              )}

              <Button
                variant="outline"
                className="w-full mt-3"
                onClick={handleGenerate}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                {isGenerating
                  ? `Generating... ${quotation.generationProgress || 0}%`
                  : quotation.currentVersion === 0
                  ? "Generate Document"
                  : "Regenerate Document"}
              </Button>

              {isStuckGenerating && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-2 text-amber-600 hover:text-amber-700"
                  onClick={handleResetGeneration}
                >
                  Generation stuck? Click to reset
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
