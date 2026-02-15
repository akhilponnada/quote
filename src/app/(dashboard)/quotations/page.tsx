"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatINR, getRelativeTime } from "@/lib/utils";
import { QUOTATION_STATUSES, QuotationStatus } from "@/types/quotation";
import {
  Plus,
  Search,
  Filter,
  MoreVertical,
  Eye,
  Download,
  Edit,
  Trash2,
  LayoutGrid,
  List,
  Kanban,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  X,
  FolderOpen,
} from "lucide-react";
import { toast } from "sonner";

type SortOption = "newest" | "oldest" | "amount_high" | "amount_low";

function getStatusBadgeVariant(status: QuotationStatus) {
  switch (status) {
    case "draft":
      return "outline";
    case "in_progress":
      return "warning";
    case "in_review":
      return "info";
    case "completed":
      return "success";
    case "rejected":
      return "destructive";
    default:
      return "outline";
  }
}

function getProgressColor(status: QuotationStatus) {
  switch (status) {
    case "completed":
      return "bg-green-500";
    case "in_progress":
      return "bg-tan-500";
    case "in_review":
      return "bg-blue-500";
    default:
      return "bg-gray-300";
  }
}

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

// Skeleton components for loading states
function TableRowSkeleton() {
  return (
    <tr className="border-b border-gray-50">
      <td className="p-4">
        <Skeleton className="h-5 w-24" />
      </td>
      <td className="p-4">
        <div className="space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      </td>
      <td className="p-4">
        <Skeleton className="h-4 w-16" />
      </td>
      <td className="p-4">
        <Skeleton className="h-4 w-24" />
      </td>
      <td className="p-4">
        <Skeleton className="h-6 w-20 rounded-full" />
      </td>
      <td className="p-4">
        <div className="w-24 space-y-1">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      </td>
      <td className="p-4">
        <Skeleton className="h-4 w-20" />
      </td>
      <td className="p-4">
        <Skeleton className="h-8 w-8 rounded" />
      </td>
    </tr>
  );
}

function GridCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <Skeleton className="h-8 w-12" />
          <Skeleton className="h-4 w-8" />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-8" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
        <Skeleton className="h-3 w-28 mt-4" />
      </CardContent>
    </Card>
  );
}

function LoadingState({ viewMode }: { viewMode: "list" | "grid" }) {
  if (viewMode === "list") {
    return (
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quotation
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                  Client
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  Capacity
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                  EMI
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  Progress
                </th>
                <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                  Updated
                </th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRowSkeleton key={i} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <GridCardSkeleton key={i} />
      ))}
    </div>
  );
}

function EmptyState({
  searchQuery,
  statusFilter,
  onClearFilters,
}: {
  searchQuery: string;
  statusFilter: string;
  onClearFilters: () => void;
}) {
  const hasFilters = searchQuery || statusFilter !== "all";

  return (
    <Card>
      <CardContent className="p-8 sm:p-12">
        <div className="flex flex-col items-center text-center max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-sage-50 flex items-center justify-center mb-4">
            {hasFilters ? (
              <Search className="h-8 w-8 text-sage-400" />
            ) : (
              <FolderOpen className="h-8 w-8 text-sage-400" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {hasFilters ? "No matching quotations" : "No quotations yet"}
          </h3>
          <p className="text-sm text-gray-500 mb-6">
            {hasFilters
              ? "We couldn't find any quotations matching your search criteria. Try adjusting your filters or search terms."
              : "Get started by creating your first solar installation quotation. It only takes a few minutes."}
          </p>
          {hasFilters ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <Button variant="outline" onClick={onClearFilters}>
                <X className="h-4 w-4 mr-2" />
                Clear Filters
              </Button>
              <Link href="/quotations/new">
                <Button className="bg-sage-600 hover:bg-sage-700 w-full sm:w-auto">
                  <Plus className="h-4 w-4 mr-2" />
                  New Quotation
                </Button>
              </Link>
            </div>
          ) : (
            <Link href="/quotations/new">
              <Button className="bg-sage-600 hover:bg-sage-700" size="lg">
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Quotation
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function QuotationsPage() {
  const { userId } = useCurrentUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortOption, setSortOption] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Fetch quotations from Convex
  const quotations = useQuery(
    api.quotations.list,
    userId ? { userId } : "skip"
  );

  const deleteQuotation = useMutation(api.quotations.remove);

  // Memoized filtering and sorting for performance
  const filteredAndSortedQuotations = useMemo(() => {
    if (!quotations) return [];

    let result = quotations.filter((q) => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch =
        q.quotationNumber.toLowerCase().includes(searchLower) ||
        q.client?.name?.toLowerCase().includes(searchLower) ||
        q.client?.city?.toLowerCase().includes(searchLower);
      const matchesStatus = statusFilter === "all" || q.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

    // Sort based on selected option
    result = [...result].sort((a, b) => {
      switch (sortOption) {
        case "newest":
          return b.updatedAt - a.updatedAt;
        case "oldest":
          return a.updatedAt - b.updatedAt;
        case "amount_high":
          return b.calculatedSummary.monthlyEMI - a.calculatedSummary.monthlyEMI;
        case "amount_low":
          return a.calculatedSummary.monthlyEMI - b.calculatedSummary.monthlyEMI;
        default:
          return 0;
      }
    });

    return result;
  }, [quotations, searchQuery, statusFilter, sortOption]);

  const handleClearFilters = useCallback(() => {
    setSearchQuery("");
    setStatusFilter("all");
  }, []);

  async function handleDelete(id: Id<"quotations">) {
    if (!confirm("Are you sure you want to delete this quotation?")) return;

    try {
      await deleteQuotation({ id });
      toast.success("Quotation deleted");
    } catch (error) {
      toast.error("Failed to delete quotation");
      console.error(error);
    }
  }

  const isLoading = quotations === undefined;
  const hasActiveFilters = searchQuery || statusFilter !== "all";
  const resultsCount = filteredAndSortedQuotations.length;
  const totalCount = quotations?.length || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Quotations</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage all your solar installation quotations
          </p>
        </div>
        <Link href="/quotations/new" className="w-full sm:w-auto">
          <Button className="bg-sage-600 hover:bg-sage-700 w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            New Quotation
          </Button>
        </Link>
      </div>

      {/* Filters & Search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4">
            {/* First row: Search and primary filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search by quotation number, client name, or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[160px]">
                  <Filter className="h-4 w-4 mr-2 text-gray-400" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {QUOTATION_STATUSES.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Sort */}
              <Select value={sortOption} onValueChange={(v) => setSortOption(v as SortOption)}>
                <SelectTrigger className="w-full sm:w-[160px]">
                  <ArrowUpDown className="h-4 w-4 mr-2 text-gray-400" />
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">
                    <span className="flex items-center">
                      <SortDesc className="h-3.5 w-3.5 mr-2 text-gray-400" />
                      Newest First
                    </span>
                  </SelectItem>
                  <SelectItem value="oldest">
                    <span className="flex items-center">
                      <SortAsc className="h-3.5 w-3.5 mr-2 text-gray-400" />
                      Oldest First
                    </span>
                  </SelectItem>
                  <SelectItem value="amount_high">
                    <span className="flex items-center">
                      <SortDesc className="h-3.5 w-3.5 mr-2 text-gray-400" />
                      Highest EMI
                    </span>
                  </SelectItem>
                  <SelectItem value="amount_low">
                    <span className="flex items-center">
                      <SortAsc className="h-3.5 w-3.5 mr-2 text-gray-400" />
                      Lowest EMI
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Second row: View toggle and results count */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-sm text-gray-500">
                {isLoading ? (
                  <Skeleton className="h-4 w-32" />
                ) : hasActiveFilters ? (
                  <span>
                    Showing <span className="font-medium text-gray-900">{resultsCount}</span> of{" "}
                    <span className="font-medium text-gray-900">{totalCount}</span> quotations
                  </span>
                ) : (
                  <span>
                    <span className="font-medium text-gray-900">{totalCount}</span>{" "}
                    {totalCount === 1 ? "quotation" : "quotations"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClearFilters}
                    className="text-sage-600 hover:text-sage-700 hover:bg-sage-50"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                )}

                {/* View Toggle */}
                <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
                  <Button
                    variant={viewMode === "list" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-8 px-3"
                    onClick={() => setViewMode("list")}
                    title="List view"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "grid" ? "secondary" : "ghost"}
                    size="sm"
                    className="h-8 px-3"
                    onClick={() => setViewMode("grid")}
                    title="Grid view"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </Button>
                  <Link href="/quotations/pipeline">
                    <Button variant="ghost" size="sm" className="h-8 px-3" title="Pipeline view">
                      <Kanban className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading State */}
      {isLoading && <LoadingState viewMode={viewMode} />}

      {/* Empty State */}
      {!isLoading && filteredAndSortedQuotations.length === 0 && (
        <EmptyState
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          onClearFilters={handleClearFilters}
        />
      )}

      {/* Quotations List */}
      {!isLoading && filteredAndSortedQuotations.length > 0 && viewMode === "list" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quotation
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                    Client
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                    Capacity
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                    EMI
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                    Progress
                  </th>
                  <th className="text-left p-4 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                    Updated
                  </th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredAndSortedQuotations.map((quotation) => {
                  const progress = getProgressValue(quotation.status as QuotationStatus);
                  return (
                    <tr
                      key={quotation._id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="p-4">
                        <Link
                          href={`/quotations/${quotation._id}`}
                          className="font-medium text-sage-700 hover:text-sage-800"
                        >
                          {quotation.quotationNumber}
                        </Link>
                        {/* Mobile: Show client name below quotation number */}
                        <div className="sm:hidden mt-1">
                          <p className="text-sm text-gray-600">
                            {quotation.client?.name || "Unknown Client"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {quotation.inputData.capacityKW} kW
                          </p>
                        </div>
                      </td>
                      <td className="p-4 hidden sm:table-cell">
                        <div>
                          <p className="font-medium text-gray-900">
                            {quotation.client?.name || "Unknown Client"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {quotation.client?.city || ""}
                          </p>
                        </div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="font-medium">
                          {quotation.inputData.capacityKW} kW
                        </span>
                      </td>
                      <td className="p-4 hidden lg:table-cell">
                        <span className="font-semibold text-sage-700">
                          {formatINR(quotation.calculatedSummary.monthlyEMI)}
                        </span>
                        <span className="text-xs text-gray-400">/mo</span>
                      </td>
                      <td className="p-4">
                        <Badge variant={getStatusBadgeVariant(quotation.status as QuotationStatus)}>
                          {quotation.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="p-4 hidden xl:table-cell">
                        <div className="w-24">
                          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                            <span>{progress}%</span>
                          </div>
                          <Progress
                            value={progress}
                            className="h-1.5"
                            indicatorClassName={getProgressColor(quotation.status as QuotationStatus)}
                          />
                        </div>
                      </td>
                      <td className="p-4 text-sm text-gray-500 hidden md:table-cell">
                        {getRelativeTime(quotation.updatedAt)}
                      </td>
                      <td className="p-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/quotations/${quotation._id}`}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/quotations/${quotation._id}/edit`}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edit
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Download className="h-4 w-4 mr-2" />
                              Download DOCX
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => handleDelete(quotation._id)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Quotations Grid */}
      {!isLoading && filteredAndSortedQuotations.length > 0 && viewMode === "grid" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAndSortedQuotations.map((quotation) => {
            const progress = getProgressValue(quotation.status as QuotationStatus);
            return (
              <Card key={quotation._id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge
                        variant={getStatusBadgeVariant(quotation.status as QuotationStatus)}
                        className="mb-2"
                      >
                        {quotation.status.replace("_", " ")}
                      </Badge>
                      <Link
                        href={`/quotations/${quotation._id}`}
                        className="block font-medium text-gray-900 hover:text-sage-700"
                      >
                        {quotation.client?.name || "Unknown Client"}
                      </Link>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {quotation.quotationNumber} • {quotation.client?.city || ""}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2 -mt-1">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/quotations/${quotation._id}`}>
                            <Eye className="h-4 w-4 mr-2" />
                            View
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/quotations/${quotation._id}/edit`}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => handleDelete(quotation._id)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-sage-700">
                      {quotation.inputData.capacityKW}
                    </span>
                    <span className="text-gray-500">kW</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-gray-500">EMI</span>
                    <span className="font-semibold">
                      {formatINR(quotation.calculatedSummary.monthlyEMI)}/mo
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1.5">
                      <span>Progress</span>
                      <span>{progress}%</span>
                    </div>
                    <Progress
                      value={progress}
                      className="h-1.5"
                      indicatorClassName={getProgressColor(quotation.status as QuotationStatus)}
                    />
                  </div>

                  <p className="text-xs text-gray-400 mt-4">
                    Updated {getRelativeTime(quotation.updatedAt)}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
