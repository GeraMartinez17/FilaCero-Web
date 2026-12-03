import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  clearAccessToken,
  logoutWebSession,
  restoreWebSession,
  setSessionToken,
} from "../../api/client";
import { AuthContext, type User } from "./auth-context";

type Envelope<T> = { data: T };
type AuthResponse = {
  user: User;
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
};
type CurrentUserResponse = { user: User };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reloadUser = useCallback(async () => {
    const response = await api.get<Envelope<CurrentUserResponse>>("/auth/me");
    const currentUser = response.data.data.user;
    if (currentUser.role === "client") {
      clearAccessToken();
      setUser(null);
      throw new Error("Esta aplicación web es exclusiva para administradores y empleados.");
    }
    setUser(currentUser);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        if (await restoreWebSession()) {
          const response = await api.get<Envelope<CurrentUserResponse>>("/auth/me");
          const currentUser = response.data.data.user;
          if (currentUser.role !== "client" && active) setUser(currentUser);
          else clearAccessToken();
        }
      } catch (sessionError) {
        if (active) {
          setError(
            sessionError instanceof Error
              ? sessionError.message
              : "No se pudo restaurar la sesión.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (values: { email: string; password: string }) => {
    const response = await api.post<Envelope<AuthResponse>>("/auth/web/login", values);
    if (response.data.data.user.role === "client") {
      clearAccessToken();
      throw new Error("Esta aplicación web solo permite el acceso a personal.");
    }
    const { user: signedInUser, access_token: token, expires_in: expiresIn } =
      response.data.data;
    setSessionToken(token, expiresIn);
    setUser(signedInUser);
    setError(null);
  }, []);

  const register = useCallback(
    async (values: {
      name: string;
      email: string;
      phone?: string;
      password: string;
      password_confirmation: string;
    }) => {
      const response = await api.post<Envelope<AuthResponse>>(
        "/auth/web/register",
        values,
      );
      const { user: registeredUser, access_token: token, expires_in: expiresIn } =
        response.data.data;
      setSessionToken(token, expiresIn);
      setUser(registeredUser);
      setError(null);
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await logoutWebSession();
    } finally {
      setUser(null);
    }
  }, []);

  const updateUser = useCallback(async (values: { name: string; phone: string | null }) => {
    const response = await api.put<Envelope<CurrentUserResponse>>("/users/me", values);
    setUser(response.data.data.user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      signIn,
      register,
      signOut,
      reloadUser,
      updateUser,
    }),
    [user, loading, error, signIn, register, signOut, reloadUser, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

