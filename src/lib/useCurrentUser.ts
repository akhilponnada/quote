"use client";

import { useAuth } from "./auth";
import { Id } from "../../convex/_generated/dataModel";

export function useCurrentUser() {
  const { user, isLoading, logout } = useAuth();

  return {
    userId: user?.id as Id<"users"> | null,
    userEmail: user?.email || null,
    userName: user?.name || null,
    isLoading,
    isAuthenticated: !!user,
    logout,
  };
}
