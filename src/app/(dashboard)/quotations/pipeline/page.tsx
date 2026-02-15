"use client";

import { useState, useCallback, useRef, useOptimistic, startTransition } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR, formatDate } from "@/lib/utils";
import { QuotationStatus, QUOTATION_STATUSES } from "@/types/quotation";
import {
  Plus,
  MoreVertical,
  MessageSquare,
  Calendar,
  LayoutGrid,
  List,
  GanttChart,
  GripVertical,
} from "lucide-react";
import { toast } from "sonner";

const statusColors: Record<QuotationStatus, string> = {
  draft: "bg-gray-100 border-gray-200",
  in_progress: "bg-amber-50 border-amber-200",
  in_review: "bg-blue-50 border-blue-200",
  completed: "bg-green-50 border-green-200",
  rejected: "bg-red-50 border-red-200",
};

const dropZoneHighlight: Record<QuotationStatus, string> = {
  draft: "ring-2 ring-gray-400 ring-offset-2 bg-gray-200/50",
  in_progress: "ring-2 ring-amber-400 ring-offset-2 bg-amber-100/50",
  in_review: "ring-2 ring-blue-400 ring-offset-2 bg-blue-100/50",
  completed: "ring-2 ring-green-400 ring-offset-2 bg-green-100/50",
  rejected: "ring-2 ring-red-400 ring-offset-2 bg-red-100/50",
};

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

// Skeleton card component for loading state
function QuotationCardSkeleton() {
  return (
    <Card className="bg-white">
      <CardContent className="p-4">
        <Skeleton className="h-3 w-20 mb-2" />
        <Skeleton className="h-5 w-32 mb-1" />
        <Skeleton className="h-3 w-24 mb-3" />
        <div className="flex items-baseline gap-2 mb-3">
          <Skeleton className="h-6 w-12" />
          <Skeleton className="h-4 w-16 ml-auto" />
        </div>
        <div className="mb-3">
          <Skeleton className="h-1.5 w-full" />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <Skeleton className="h-6 w-6 rounded-full" />
          <Skeleton className="h-4 w-12" />
        </div>
      </CardContent>
    </Card>
  );
}

// Skeleton column component for loading state
function ColumnSkeleton({ status }: { status: QuotationStatus }) {
  const statusInfo = QUOTATION_STATUSES.find((s) => s.value === status);
  return (
    <div className={`w-80 flex-shrink-0 rounded-xl ${statusColors[status]} border p-3`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-gray-900">
            {statusInfo?.label || status}
          </h3>
          <Skeleton className="h-5 w-6 rounded-full" />
        </div>
        <Skeleton className="h-7 w-7 rounded" />
      </div>
      <div className="space-y-3">
        <QuotationCardSkeleton />
        <QuotationCardSkeleton />
      </div>
    </div>
  );
}

type Quotation = {
  _id: Id<"quotations">;
  quotationNumber: string;
  status: string;
  currentVersion: number;
  dueDate?: number;
  client?: {
    name?: string;
    city?: string;
  } | null;
  inputData: {
    capacityKW: number;
  };
  calculatedSummary: {
    monthlyEMI: number;
  };
};

export default function PipelinePage() {
  const { userId } = useCurrentUser();
  const [view, setView] = useState<"kanban" | "timeline" | "spreadsheet">("kanban");
  const [draggedItem, setDraggedItem] = useState<Quotation | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<QuotationStatus | null>(null);
  const dragCounter = useRef<Record<string, number>>({});

  // Fetch all quotations from Convex
  const quotations = useQuery(
    api.quotations.list,
    userId ? { userId } : "skip"
  );

  const updateStatusMutation = useMutation(api.quotations.updateStatus);

  // Optimistic state for immediate UI feedback
  const [optimisticQuotations, setOptimisticQuotations] = useOptimistic(
    quotations || [],
    (currentQuotations, update: { id: Id<"quotations">; newStatus: QuotationStatus }) => {
      return currentQuotations.map((q) =>
        q._id === update.id ? { ...q, status: update.newStatus } : q
      );
    }
  );

  const columns: QuotationStatus[] = ["draft", "in_progress", "in_review", "completed"];

  // Group quotations by status (use optimistic data)
  const quotationsByStatus = columns.reduce((acc, status) => {
    acc[status] = optimisticQuotations.filter((q) => q.status === status);
    return acc;
  }, {} as Record<QuotationStatus, Quotation[]>);

  // Drag handlers
  const handleDragStart = useCallback((e: React.DragEvent, quotation: Quotation) => {
    setDraggedItem(quotation);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", quotation._id);

    // Add dragging class after a small delay to prevent flash
    const target = e.currentTarget as HTMLElement;
    setTimeout(() => {
      target.classList.add("opacity-50", "scale-95");
    }, 0);
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    const target = e.currentTarget as HTMLElement;
    target.classList.remove("opacity-50", "scale-95");
    setDraggedItem(null);
    setDragOverColumn(null);
    dragCounter.current = {};
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent, status: QuotationStatus) => {
    e.preventDefault();
    dragCounter.current[status] = (dragCounter.current[status] || 0) + 1;
    if (draggedItem && draggedItem.status !== status) {
      setDragOverColumn(status);
    }
  }, [draggedItem]);

  const handleDragLeave = useCallback((e: React.DragEvent, status: QuotationStatus) => {
    e.preventDefault();
    dragCounter.current[status] = (dragCounter.current[status] || 0) - 1;
    if (dragCounter.current[status] === 0) {
      if (dragOverColumn === status) {
        setDragOverColumn(null);
      }
    }
  }, [dragOverColumn]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent, newStatus: QuotationStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    dragCounter.current = {};

    if (!draggedItem || !userId) return;
    if (draggedItem.status === newStatus) return;

    const quotationId = draggedItem._id;

    // Optimistic update
    startTransition(() => {
      setOptimisticQuotations({ id: quotationId, newStatus });
    });

    try {
      await updateStatusMutation({
        id: quotationId,
        status: newStatus,
        userId,
      });
      toast.success(`Moved to ${QUOTATION_STATUSES.find(s => s.value === newStatus)?.label || newStatus}`);
    } catch (error) {
      // Revert optimistic update by triggering a re-render
      toast.error("Failed to update status");
      console.error(error);
    }

    setDraggedItem(null);
  }, [draggedItem, userId, updateStatusMutation, setOptimisticQuotations]);

  // Loading state with skeleton
  if (quotations === undefined) {
    return (
      <div className="h-[calc(100vh-8rem)] flex flex-col animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Pipeline</h1>
            <p className="text-sm text-gray-500 mt-1">
              Track quotations through their lifecycle
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-64 rounded-lg" />
            <Skeleton className="h-10 w-36 rounded-lg" />
          </div>
        </div>

        {/* Skeleton Kanban Board */}
        <div className="flex-1 overflow-x-auto pb-4">
          <div className="flex gap-4 h-full min-w-max">
            {columns.map((status) => (
              <ColumnSkeleton key={status} status={status} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Pipeline</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track quotations through their lifecycle
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
            <Button
              variant={view === "spreadsheet" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-3"
              onClick={() => setView("spreadsheet")}
            >
              <List className="h-4 w-4 mr-1" />
              Spreadsheet
            </Button>
            <Button
              variant={view === "timeline" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-3"
              onClick={() => setView("timeline")}
            >
              <GanttChart className="h-4 w-4 mr-1" />
              Timeline
            </Button>
            <Button
              variant={view === "kanban" ? "secondary" : "ghost"}
              size="sm"
              className="h-8 px-3"
              onClick={() => setView("kanban")}
            >
              <LayoutGrid className="h-4 w-4 mr-1" />
              Kanban
            </Button>
          </div>

          <Link href="/quotations/new">
            <Button className="bg-sage-600 hover:bg-sage-700">
              <Plus className="h-4 w-4 mr-2" />
              New Quotation
            </Button>
          </Link>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-4 h-full min-w-max">
          {columns.map((status) => {
            const statusInfo = QUOTATION_STATUSES.find((s) => s.value === status);
            const columnQuotations = quotationsByStatus[status] || [];
            const isDropTarget = dragOverColumn === status && draggedItem?.status !== status;

            return (
              <div
                key={status}
                className={`w-80 flex-shrink-0 rounded-xl border p-3 transition-all duration-200 ${
                  statusColors[status]
                } ${isDropTarget ? dropZoneHighlight[status] : ""}`}
                onDragEnter={(e) => handleDragEnter(e, status)}
                onDragLeave={(e) => handleDragLeave(e, status)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, status)}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-gray-900">
                      {statusInfo?.label || status}
                    </h3>
                    <Badge variant="outline" className="font-normal">
                      {columnQuotations.length}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </div>

                {/* Drop zone indicator */}
                {isDropTarget && (
                  <div className="mb-3 p-3 border-2 border-dashed border-gray-400 rounded-lg bg-white/50 text-center text-sm text-gray-600 animate-pulse">
                    Drop here to move to {statusInfo?.label}
                  </div>
                )}

                {/* Quotation Cards */}
                <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-16rem)]">
                  {columnQuotations.map((quotation) => {
                    const progress = getProgressValue(quotation.status as QuotationStatus);
                    const isDragging = draggedItem?._id === quotation._id;

                    return (
                      <div
                        key={quotation._id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, quotation)}
                        onDragEnd={handleDragEnd}
                        className={`group transition-all duration-200 ${
                          isDragging ? "opacity-50 scale-95" : ""
                        }`}
                      >
                        <Card className="hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing bg-white group-hover:ring-1 group-hover:ring-gray-200">
                          <CardContent className="p-4">
                            {/* Drag handle */}
                            <div className="flex items-center gap-2 mb-2">
                              <GripVertical className="h-4 w-4 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                              <span className="text-xs text-gray-500">
                                {quotation.quotationNumber}
                              </span>
                            </div>

                            {/* Client Name - clickable to view details */}
                            <Link
                              href={`/quotations/${quotation._id}`}
                              className="block hover:text-sage-700"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <h4 className="font-medium text-gray-900 mb-1 hover:text-sage-700 transition-colors">
                                {quotation.client?.name || "Unknown Client"}
                              </h4>
                            </Link>
                            {quotation.client?.city && (
                              <p className="text-xs text-gray-500 mb-3">
                                {quotation.client.city}
                              </p>
                            )}

                            {/* Capacity & EMI */}
                            <div className="flex items-baseline gap-2 mb-3">
                              <span className="text-lg font-bold text-sage-700">
                                {quotation.inputData.capacityKW}
                              </span>
                              <span className="text-xs text-gray-500">kW</span>
                              <span className="ml-auto text-sm font-medium text-gray-700">
                                {formatINR(quotation.calculatedSummary.monthlyEMI)}/mo
                              </span>
                            </div>

                            {/* Progress */}
                            <div className="mb-3">
                              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                <span>Progress</span>
                                <span>{progress}%</span>
                              </div>
                              <Progress
                                value={progress}
                                className="h-1.5"
                                indicatorClassName={
                                  progress === 100
                                    ? "bg-green-500"
                                    : progress > 50
                                    ? "bg-sage-500"
                                    : "bg-tan-500"
                                }
                              />
                            </div>

                            {/* Due Date */}
                            {quotation.dueDate && (
                              <div className="flex items-center gap-1 text-xs text-gray-500 mb-3">
                                <Calendar className="h-3 w-3" />
                                <span>
                                  Due {formatDate(quotation.dueDate)}
                                </span>
                              </div>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                              {/* Assigned To placeholder */}
                              <div className="h-6 w-6 rounded-full border-2 border-dashed border-gray-300" />

                              {/* Version indicator */}
                              <div className="flex items-center gap-3 text-gray-400">
                                <div className="flex items-center gap-1">
                                  <MessageSquare className="h-3.5 w-3.5" />
                                  <span className="text-xs">v{quotation.currentVersion}</span>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}

                  {columnQuotations.length === 0 && !isDropTarget && (
                    <div className="p-4 text-center text-gray-400 text-sm">
                      No quotations
                    </div>
                  )}

                  {/* Add Card Button */}
                  <Link href="/quotations/new">
                    <Button
                      variant="ghost"
                      className="w-full h-10 border-2 border-dashed border-gray-200 text-gray-400 hover:text-gray-600 hover:border-gray-300"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add quotation
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
