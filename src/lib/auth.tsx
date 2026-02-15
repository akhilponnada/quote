"use client";

import { createContext, useContext, useEffect, ReactNode, useSyncExternalStore, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Id } from "../../convex/_generated/dataModel";

interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (userId: string, email: string, name: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: () => {},
  logout: () => {},
});

// Helper to read user from localStorage
function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const userId = localStorage.getItem("userId");
  const userEmail = localStorage.getItem("userEmail");
  const userName = localStorage.getItem("userName");
  if (userId && userEmail && userName) {
    return { id: userId, email: userEmail, name: userName };
  }
  return null;
}

// Subscribe function for useSyncExternalStore
function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

// Get snapshot of localStorage user data
function getSnapshot(): string {
  const user = getStoredUser();
  return user ? JSON.stringify(user) : "";
}

// Server snapshot (always empty)
function getServerSnapshot(): string {
  return "";
}

// Mounted state tracking for hydration
let isMountedGlobal = false;
const mountListeners = new Set<() => void>();

function subscribeToMounted(callback: () => void) {
  mountListeners.add(callback);
  return () => mountListeners.delete(callback);
}

function getMountedSnapshot(): boolean {
  return isMountedGlobal;
}

function getServerMountedSnapshot(): boolean {
  return false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const hasRedirectedRef = useRef(false);

  // Use useSyncExternalStore to properly sync with localStorage
  const userSnapshot = useSyncExternalStore(subscribeToStorage, getSnapshot, getServerSnapshot);
  const user = userSnapshot ? (JSON.parse(userSnapshot) as User) : null;

  // Track mounted state using useSyncExternalStore to avoid setState in effect
  const isMounted = useSyncExternalStore(subscribeToMounted, getMountedSnapshot, getServerMountedSnapshot);

  // Mark as mounted after first render
  useEffect(() => {
    if (!isMountedGlobal) {
      isMountedGlobal = true;
      mountListeners.forEach(cb => cb());
    }
  }, []);

  // isLoading is true until hydration is complete
  const isLoading = !isMounted;

  // Handle redirects
  useEffect(() => {
    if (isLoading) return;

    const isAuthPage = pathname === "/login" || pathname === "/register";

    if (!user && !isAuthPage) {
      if (!hasRedirectedRef.current) {
        hasRedirectedRef.current = true;
        router.push("/login");
      }
    } else if (user && isAuthPage) {
      if (!hasRedirectedRef.current) {
        hasRedirectedRef.current = true;
        router.push("/dashboard");
      }
    } else {
      hasRedirectedRef.current = false;
    }
  }, [user, isLoading, pathname, router]);

  const login = useCallback((userId: string, email: string, name: string) => {
    localStorage.setItem("userId", userId);
    localStorage.setItem("userEmail", email);
    localStorage.setItem("userName", name);
    // Dispatch storage event to trigger re-render
    window.dispatchEvent(new Event("storage"));
    router.push("/dashboard");
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem("userId");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userName");
    // Dispatch storage event to trigger re-render
    window.dispatchEvent(new Event("storage"));
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export function getUserId(): Id<"users"> | null {
  if (typeof window === "undefined") return null;
  const userId = localStorage.getItem("userId");
  return userId as Id<"users"> | null;
}
