import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getMe, logout as apiLogout } from "@/api/authApi";
import { clearChatState } from "@/lib/chatStorage";
import { isAdminRole, isEmployeeRole, canAssistCustomers as roleCanAssist } from "@/lib/roles";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const result = await getMe();
      setUser(result.user);
      return result.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshMe().finally(() => setLoading(false));
  }, [refreshMe]);

  const signIn = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      /* cookie cleared client-side intent even if network fails */
    }
    clearChatState();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: isAdminRole(user?.role),
      isEmployee: isEmployeeRole(user?.role),
      canAssistCustomers: roleCanAssist(user?.role),
      signIn,
      signOut,
      refreshMe,
    }),
    [user, loading, signIn, signOut, refreshMe],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
