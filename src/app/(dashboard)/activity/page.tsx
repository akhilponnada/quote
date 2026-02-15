"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getRelativeTime } from "@/lib/utils";
import { ActivityPageSkeleton } from "@/components/ui/skeletons";
import {
  FileText,
  Activity,
  Plus,
} from "lucide-react";

export default function ActivityPage() {
  const { userId } = useCurrentUser();

  // Fetch all activity
  const recentActivity = useQuery(
    api.quotations.getRecentActivity,
    userId ? { userId, limit: 50 } : "skip"
  );

  // Loading state
  if (recentActivity === undefined) {
    return <ActivityPageSkeleton />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Activity</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track all quotation activity and changes
          </p>
        </div>
        <Link href="/quotations/new">
          <Button className="bg-sage-600 hover:bg-sage-700">
            <Plus className="h-4 w-4 mr-2" />
            New Quotation
          </Button>
        </Link>
      </div>

      {/* Activity List */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-sage-600" />
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentActivity.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p className="text-sm">No activity yet</p>
                <p className="text-xs mt-1">Activity will appear here as you create and update quotations</p>
              </div>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity._id} className="flex items-start gap-4 p-4 rounded-lg hover:bg-gray-50 transition-colors">
                  <div
                    className={`h-10 w-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      activity.action === "created"
                        ? "bg-blue-50"
                        : activity.action === "completed" || activity.action === "status_changed"
                        ? "bg-green-50"
                        : activity.action === "document_generated"
                        ? "bg-purple-50"
                        : "bg-tan-50"
                    }`}
                  >
                    <FileText
                      className={`h-5 w-5 ${
                        activity.action === "created"
                          ? "text-blue-500"
                          : activity.action === "completed" || activity.action === "status_changed"
                          ? "text-green-500"
                          : activity.action === "document_generated"
                          ? "text-purple-500"
                          : "text-tan-500"
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900">
                        {activity.action === "created" && "Quotation Created"}
                        {activity.action === "status_changed" && "Status Changed"}
                        {activity.action === "document_generated" && "Document Generated"}
                        {activity.action === "completed" && "Quotation Completed"}
                      </p>
                      <span className="text-xs text-gray-400">
                        {getRelativeTime(activity.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      <span className="font-medium text-sage-700">{activity.quotation?.quotationNumber || "Quotation"}</span>
                      {activity.client?.name && (
                        <> for <span className="font-medium">{activity.client.name}</span></>
                      )}
                    </p>
                    {activity.details && (
                      <p className="text-xs text-gray-500 mt-1">{activity.details}</p>
                    )}
                  </div>
                  {activity.quotation && (
                    <Link href={`/quotations/${activity.quotation._id}`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
