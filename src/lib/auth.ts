"use client";

import { useEffect, useState } from "react";
import { getBrowserSupabaseClient } from "./supabase";

export type UserRole = "admin" | "member";

type RoleState = {
  loading: boolean;
  role: UserRole | null;
  isAdmin: boolean;
  userId: string | null;
  email: string | null;
};

/**
 * Lê o papel do usuário corrente em public.user_roles.
 *
 * Não confunde "controle de UI" com "controle de acesso real":
 * a autoridade final é a RLS no Postgres (migration 004). Se um
 * usuário forjar este hook no navegador, o banco continua barrando
 * as operações administrativas.
 */
export function useCurrentUserRole(): RoleState {
  const [state, setState] = useState<RoleState>({
    loading: true,
    role: null,
    isAdmin: false,
    userId: null,
    email: null,
  });

  useEffect(() => {
    let cancelled = false;
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setState({ loading: false, role: null, isAdmin: false, userId: null, email: null });
      return;
    }

    async function load() {
      const { data: userData } = await supabase!.auth.getUser();
      const user = userData?.user ?? null;
      if (!user) {
        if (!cancelled) {
          setState({ loading: false, role: null, isAdmin: false, userId: null, email: null });
        }
        return;
      }

      const { data, error } = await supabase!
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;
      const role = (!error && data?.role) ? (data.role as UserRole) : null;
      setState({
        loading: false,
        role,
        isAdmin: role === "admin",
        userId: user.id,
        email: user.email ?? null,
      });
    }

    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
