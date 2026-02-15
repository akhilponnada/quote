"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { formatINR, formatNumber, getRelativeTime } from "@/lib/utils";
import { QuotationStatus } from "@/types/quotation";
import {
  FileText,
  Users,
  TrendingUp,
  Zap,
  ArrowUpRight,
  Plus,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useState, useEffect } from "react";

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
function StatCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-10 w-10 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton({ height = "h-64" }: { height?: string }) {
  // Predefined heights to avoid hydration mismatch from Math.random()
  const barHeights = [45, 70, 55, 85, 60, 75];
  return (
    <div className={`${height} flex items-end gap-2 px-4`}>
      {barHeights.map((h, i) => (
        <div key={i} className="flex-1 flex flex-col justify-end">
          <Skeleton
            className="w-full rounded-t-sm"
            style={{ height: `${h}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function PieChartSkeleton() {
  return (
    <div className="h-48 flex items-center justify-center">
      <Skeleton className="h-36 w-36 rounded-full" />
    </div>
  );
}

function ActivitySkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

function QuotationCardSkeleton() {
  return (
    <div className="p-3 rounded-lg border border-gray-100">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-8" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { userId } = useCurrentUser();
  const [chartsReady, setChartsReady] = useState(false);

  // Delay chart rendering to ensure container has dimensions
  useEffect(() => {
    const timer = setTimeout(() => setChartsReady(true), 100);
    return () => clearTimeout(timer);
  }, []);

  // Fetch stats from Convex
  const stats = useQuery(
    api.quotations.getStats,
    userId ? { userId } : "skip"
  );

  // Fetch recent quotations
  const quotations = useQuery(
    api.quotations.list,
    userId ? { userId } : "skip"
  );

  // Fetch recent activity
  const recentActivity = useQuery(
    api.quotations.getRecentActivity,
    userId ? { userId, limit: 5 } : "skip"
  );

  // Fetch clients count
  const clients = useQuery(
    api.clients.list,
    userId ? { userId } : "skip"
  );

  const isLoading = stats === undefined || quotations === undefined;

  // Transform data for charts
  const pipelineData = [
    { name: "Draft", value: stats?.byStatus.draft || 0, color: "#9ca3af" },
    { name: "In Progress", value: stats?.byStatus.in_progress || 0, color: "#c4a77d" },
    { name: "In Review", value: stats?.byStatus.in_review || 0, color: "#8b9a7d" },
    { name: "Completed", value: stats?.byStatus.completed || 0, color: "#22c55e" },
  ];

  // Check if there's any data for the pie chart
  const hasPipelineData = pipelineData.some(item => item.value > 0);

  // Generate monthly data from quotations
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonth = new Date().getMonth();
  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const monthIndex = (currentMonth - 5 + i + 12) % 12;
    return monthNames[monthIndex];
  });

  const monthlyData = last6Months.map((month) => {
    const monthQuotations = (quotations || []).filter((q) => {
      const date = new Date(q.createdAt);
      return monthNames[date.getMonth()] === month;
    });
    const totalEMI = monthQuotations.reduce((sum, q) => sum + q.calculatedSummary.monthlyEMI, 0);
    return {
      month,
      quotations: monthQuotations.length,
      emi: totalEMI,
    };
  });

  const recentQuotations = (quotations || []).slice(0, 3);
  const totalClients = clients?.length || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Welcome back! Here&apos;s your quotation overview.
          </p>
        </div>
        <Link href="/quotations/new">
          <Button className="bg-sage-600 hover:bg-sage-700">
            <Plus className="h-4 w-4 mr-2" />
            New Quotation
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Quotations</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {stats?.total || 0}
                    </p>
                    <div className="flex items-center gap-1 mt-2 text-sm">
                      <ArrowUpRight className="h-4 w-4 text-green-500" />
                      <span className="text-green-600 font-medium">+{stats?.thisMonth || 0}</span>
                      <span className="text-gray-400">this month</span>
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-sage-50 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-sage-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Active Clients</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {totalClients}
                    </p>
                    <div className="flex items-center gap-1 mt-2 text-sm">
                      <ArrowUpRight className="h-4 w-4 text-green-500" />
                      <span className="text-gray-400">Solar customers</span>
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-tan-50 flex items-center justify-center">
                    <Users className="h-5 w-5 text-tan-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Capacity</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {formatNumber(stats?.totalCapacityKW || 0)} kW
                    </p>
                    <div className="flex items-center gap-1 mt-2 text-sm">
                      <Zap className="h-4 w-4 text-amber-500" />
                      <span className="text-gray-500">Solar installations</span>
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-amber-50 flex items-center justify-center">
                    <Zap className="h-5 w-5 text-amber-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Conversion Rate</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {stats?.conversionRate || 0}%
                    </p>
                    <div className="flex items-center gap-1 mt-2 text-sm">
                      <ArrowUpRight className="h-4 w-4 text-green-500" />
                      <span className="text-gray-500">Completed quotations</span>
                    </div>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-green-50 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Trends */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">Monthly Trends</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !chartsReady ? (
              <ChartSkeleton />
            ) : (
              <div className="h-64 w-full" style={{ minHeight: 256, minWidth: 0 }}>
                <ResponsiveContainer width="100%" height={256}>
                  <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="emiGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b9a7d" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#8b9a7d" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#fff",
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px",
                      }}
                      formatter={(value) => [formatINR(value as number), "EMI Value"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="emi"
                      stroke="#8b9a7d"
                      strokeWidth={2}
                      fill="url(#emiGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pipeline Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-medium">Pipeline Status</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !chartsReady ? (
              <>
                <PieChartSkeleton />
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Skeleton className="h-3 w-3 rounded-full" />
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-4 ml-auto" />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="h-48 w-full" style={{ minHeight: 192, minWidth: 0 }}>
                  {hasPipelineData ? (
                    <ResponsiveContainer width="100%" height={192}>
                      <PieChart>
                        <Pie
                          data={pipelineData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {pipelineData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#fff",
                            border: "1px solid #e5e7eb",
                            borderRadius: "8px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                      No quotations yet
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {pipelineData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <div
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-xs text-gray-600">{item.name}</span>
                      <span className="text-xs font-medium text-gray-900 ml-auto">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Quotations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium">Recent Activity</CardTitle>
              <Button variant="ghost" size="sm" className="text-sage-600">
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {recentActivity === undefined ? (
              <ActivitySkeleton />
            ) : (recentActivity || []).length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-sm">
                No recent activity
              </div>
            ) : (
              <div className="space-y-4">
                {(recentActivity || []).map((activity) => (
                  <div key={activity._id} className="flex items-start gap-3">
                    <div
                      className={`h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        activity.action === "created"
                          ? "bg-blue-50"
                          : activity.action === "completed" || activity.action === "status_changed"
                          ? "bg-green-50"
                          : "bg-tan-50"
                      }`}
                    >
                      <FileText
                        className={`h-4 w-4 ${
                          activity.action === "created"
                            ? "text-blue-500"
                            : activity.action === "completed" || activity.action === "status_changed"
                            ? "text-green-500"
                            : "text-tan-500"
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900">
                        <span className="font-medium">{activity.quotation?.quotationNumber || "Quotation"}</span>
                        {" "}
                        {activity.action === "created" && "was created for"}
                        {activity.action === "status_changed" && "status changed:"}
                        {activity.action === "document_generated" && "document generated for"}
                        {activity.action === "completed" && "was completed for"}
                        {" "}
                        <span className="font-medium">{activity.client?.name || ""}</span>
                      </p>
                      {activity.details && (
                        <p className="text-xs text-gray-500 mt-0.5">{activity.details}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        {getRelativeTime(activity.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Quotations */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-medium">Recent Quotations</CardTitle>
              <Link href="/quotations">
                <Button variant="ghost" size="sm" className="text-sage-600">
                  View All
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                <QuotationCardSkeleton />
                <QuotationCardSkeleton />
                <QuotationCardSkeleton />
              </div>
            ) : recentQuotations.length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-sm">
                No quotations yet. Create your first one!
              </div>
            ) : (
              <div className="space-y-4">
                {recentQuotations.map((quotation) => {
                  const progress = getProgressValue(quotation.status as QuotationStatus);
                  return (
                    <Link
                      key={quotation._id}
                      href={`/quotations/${quotation._id}`}
                      className="block p-3 rounded-lg border border-gray-100 hover:border-gray-200 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-gray-900">
                              {quotation.client?.name || "Unknown Client"}
                            </span>
                            <Badge
                              variant={
                                quotation.status === "completed"
                                  ? "success"
                                  : quotation.status === "in_progress"
                                  ? "warning"
                                  : quotation.status === "in_review"
                                  ? "info"
                                  : "outline"
                              }
                            >
                              {quotation.status.replace("_", " ")}
                            </Badge>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {quotation.quotationNumber} • {quotation.inputData.capacityKW} kW
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-sage-700">
                          {formatINR(quotation.calculatedSummary.monthlyEMI)}/mo
                        </p>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                          <span>Progress</span>
                          <span>{progress}%</span>
                        </div>
                        <Progress
                          value={progress}
                          className="h-1.5"
                          indicatorClassName={
                            quotation.status === "completed"
                              ? "bg-green-500"
                              : quotation.status === "in_progress"
                              ? "bg-tan-500"
                              : "bg-sage-500"
                          }
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
