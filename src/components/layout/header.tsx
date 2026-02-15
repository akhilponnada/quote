"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  ChevronRight,
} from "lucide-react";

const breadcrumbMap: Record<string, string> = {
  dashboard: "Dashboard",
  quotations: "Quotations",
  clients: "Clients",
  pipeline: "Pipeline",
  new: "New Quotation",
  activity: "Activity",
};

export function Header() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);

  // Generate breadcrumbs from pathname
  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs = segments.map((segment, index) => ({
    name: breadcrumbMap[segment] || segment,
    href: "/" + segments.slice(0, index + 1).join("/"),
    isLast: index === segments.length - 1,
  }));

  return (
    <header className="h-16 border-b border-gray-100 bg-white px-6 flex items-center justify-between">
      {/* Left: Breadcrumbs */}
      <div className="flex items-center gap-2 text-sm">
        {breadcrumbs.map((crumb, index) => (
          <div key={crumb.href} className="flex items-center gap-2">
            {index > 0 && <ChevronRight className="h-4 w-4 text-gray-300" />}
            <span
              className={
                crumb.isLast
                  ? "font-medium text-gray-900"
                  : "text-gray-500 hover:text-gray-700 cursor-pointer"
              }
            >
              {crumb.name}
            </span>
          </div>
        ))}
      </div>

      {/* Right: Search */}
      <div className="flex items-center gap-4">
        <div className="relative">
          {searchOpen ? (
            <Input
              type="text"
              placeholder="Search quotations, clients..."
              className="w-64 h-9 pl-9"
              autoFocus
              onBlur={() => setSearchOpen(false)}
            />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="h-4 w-4 text-gray-500" />
            </Button>
          )}
          {searchOpen && (
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          )}
        </div>
      </div>
    </header>
  );
}
