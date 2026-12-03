import { createContext } from "react";

export type WebRole = "admin" | "employee";

export type User = {
  id: number;
  name: string;
  email: string;
  role: WebRole | "client";
  phone: string | null;
  is_active?: boolean;
  created_at?: string;
};

export type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: (values: { email: string; password: string }) => Promise<void>;
  register: (values: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
  updateUser: (values: { name: string; phone: string | null }) => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
