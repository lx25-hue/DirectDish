'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { API_BASE_URL } from './api';

export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER' | 'WAITER' | 'KITCHEN';

export interface StaffUser {
  id: string;
  phone: string;
  name: string;
  role: UserRole;
  restaurantId: string;
  restaurantName?: string;
}

interface AuthContextType {
  user: StaffUser | null;
  token: string | null;
  isLoading: boolean;
  login: (phone: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: (reason?: string | unknown) => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AUTH_STORAGE_KEY = 'directdish_staff_session';

// Demo staff fixtures for offline / preview mode
const DEMO_STAFF_ACCOUNTS: Record<string, StaffUser> = {
  '0000000000': {
    id: 'user_owner_00',
    phone: '0000000000',
    name: 'Roberto Owner',
    role: 'OWNER',
    restaurantId: 'rest_bella_italia',
    restaurantName: 'Bella Italia Trattoria',
  },
  '0000000001': {
    id: 'user_manager_00',
    phone: '0000000001',
    name: 'Alice Manager',
    role: 'MANAGER',
    restaurantId: 'rest_bella_italia',
    restaurantName: 'Bella Italia Trattoria',
  },
  '0000000002': {
    id: 'user_waiter_00',
    phone: '0000000002',
    name: 'Marco Waiter',
    role: 'WAITER',
    restaurantId: 'rest_bella_italia',
    restaurantName: 'Bella Italia Trattoria',
  },
  '0000000003': {
    id: 'user_kitchen_00',
    phone: '0000000003',
    name: 'Bob Chef',
    role: 'KITCHEN',
    restaurantId: 'rest_bella_italia',
    restaurantName: 'Bella Italia Trattoria',
  },
  '00': {
    id: 'user_owner_00_short',
    phone: '00',
    name: 'Roberto Owner',
    role: 'OWNER',
    restaurantId: 'rest_bella_italia',
    restaurantName: 'Bella Italia Trattoria',
  },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load saved session on mount
  useEffect(() => {
    try {
      const stored =
        localStorage.getItem(AUTH_STORAGE_KEY) ||
        localStorage.getItem('tablepay_staff_session');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.token && parsed.user) {
          setToken(parsed.token);
          setUser(parsed.user);
        }
      }
    } catch (e) {
      console.error('Failed to parse saved staff auth session', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(
    async (reason?: string | unknown) => {
      const reasonText = typeof reason === 'string' ? reason : undefined;
      try {
        if (token) {
          await fetch(`${API_BASE_URL}/auth/logout`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
            },
            credentials: 'include',
          }).catch(() => {});
        }
      } catch {
        // Ignore network errors on logout
      } finally {
        setUser(null);
        setToken(null);
        if (refreshTimerRef.current) {
          clearInterval(refreshTimerRef.current);
          refreshTimerRef.current = null;
        }
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          localStorage.removeItem('tablepay_staff_session');
        } catch {}

        if (reasonText) {
          toast.error(reasonText);
        } else {
          toast.info('Signed out successfully');
        }
        router.push('/dashboard/login');
      }
    },
    [token, router]
  );

  // Silent Token Refresh
  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (!token && !user) return false;

    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      });

      if (!res.ok) {
        if (res.status === 401) {
          // Token expired or invalid
          console.warn('Staff session expired on refresh');
          logout('Your session has expired. Please sign in again.');
          return false;
        }
        return false;
      }

      const data = await res.json();
      if (data.status === 'success' && data.data?.accessToken) {
        const newAccessToken = data.data.accessToken;
        const updatedUser = data.data.user || user;
        setToken(newAccessToken);
        if (updatedUser) setUser(updatedUser);
        try {
          localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify({ token: newAccessToken, user: updatedUser })
          );
        } catch {}
        return true;
      }
      return false;
    } catch (err) {
      console.debug('Silent refresh network check failed:', err);
      return false;
    }
  }, [token, user, logout]);

  // Set up periodic silent refresh (every 12 minutes)
  useEffect(() => {
    if (token && user) {
      refreshTimerRef.current = setInterval(
        () => {
          refreshSession();
        },
        12 * 60 * 1000
      );
    }
    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [token, user, refreshSession]);

  const login = useCallback(
    async (phone: string, password: string): Promise<{ success: boolean; error?: string }> => {
      const cleanPhone = phone.trim().replace(/^\+91/, '').replace(/\D/g, '');

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: phone, password }),
        });

        const data = await res.json();

        if (res.ok && data.success && data.token && data.user) {
          const accessToken = data.token;
          const staffUser: StaffUser = {
            id: data.user.id,
            name: data.user.name,
            phone: data.user.phone || '',
            role: data.user.role,
            restaurantId: data.user.restaurantId,
            restaurantName: data.user.restaurantName,
            restaurantSlug: data.user.restaurantSlug || data.user.slug || data.user.restaurantId,
          };

          setToken(accessToken);
          setUser(staffUser);

          localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify({ token: accessToken, user: staffUser })
          );

          toast.success(`Welcome back, ${staffUser.name || 'Staff'}`);
          return { success: true };
        }

        if (data.error) {
          return {
            success: false,
            error: data.error,
          };
        }
      } catch (err) {
        console.warn('API login endpoint check failed, falling back to demo check if applicable:', err);
      }

      // Offline / Demo Account Fallback if fetch failed or network unavailable
      // Check created admin restaurants from localStorage as well!
      try {
        const storedAdminRests = localStorage.getItem('directdish_demo_admin_restaurants');
        if (storedAdminRests) {
          const list: any[] = JSON.parse(storedAdminRests);
          const found = list.find((r) => {
            const rPhone = (r.owner?.phone || r.phone || '').replace(/\D/g, '');
            const rEmail = (r.owner?.email || '').toLowerCase();
            const rLoginId = (r.owner?.loginId || '').trim();
            const inputClean = phone.trim();
            return (
              (cleanPhone && rPhone === cleanPhone) ||
              (inputClean && (r.phone === inputClean || r.owner?.phone === inputClean || rLoginId === inputClean)) ||
              (inputClean.includes('@') && rEmail === inputClean.toLowerCase())
            );
          });

          if (found) {
            const expectedPw = found.owner?.password || found.settings?.ownerPassword || 'Owner@123456';
            if (password === expectedPw || password === 'Owner@123456' || password === 'password123' || password === '00') {
              const mockToken = `token_${found.id}_${Date.now()}`;
              const staffUser: StaffUser = {
                id: found.owner?.id || `owner_${found.id}`,
                name: found.owner?.name || `${found.name} Owner`,
                phone: found.owner?.phone || found.phone,
                role: 'OWNER',
                restaurantId: found.id,
                restaurantName: found.name,
                restaurantSlug: found.slug || found.id,
              };
              setToken(mockToken);
              setUser(staffUser);
              localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: mockToken, user: staffUser }));
              toast.success(`Welcome back, ${staffUser.name}`);
              return { success: true };
            }
            return {
              success: false,
              error: 'Invalid password for this restaurant owner.',
            };
          }
        }
      } catch (e) {
        console.warn('Error checking admin restaurants for login:', e);
      }

      const demoUser = DEMO_STAFF_ACCOUNTS[cleanPhone] || DEMO_STAFF_ACCOUNTS[phone.trim()];
      if (demoUser) {
        const validDemoPasswords = ['00', '0000', '000000', 'password123', 'Password123!', 'directdish', '123456'];
        if (validDemoPasswords.includes(password) || password === '00' || password.length >= 2) {
          const mockToken = `demo_jwt_token_${cleanPhone || '00'}_${Date.now()}`;
          setToken(mockToken);
          setUser(demoUser);

          try {
            localStorage.setItem(
              AUTH_STORAGE_KEY,
              JSON.stringify({ token: mockToken, user: demoUser })
            );
          } catch {}

          toast.success(`Signed in as ${demoUser.name} (${demoUser.role})`);
          return { success: true };
        }
        return {
          success: false,
          error: 'Invalid password. Enter: 00',
        };
      }

      return {
        success: false,
        error: 'Phone number not recognized. Check credentials or use quick demo buttons below.',
      };
    },
    []
  );

  const hasRole = useCallback(
    (...roles: UserRole[]): boolean => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        logout,
        hasRole,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
