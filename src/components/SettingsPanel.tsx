"use client";

import { useEffect, useState } from "react";
import { Users, UserPlus, KeyRound, Mail, Trash2, ShieldCheck, Lock, RefreshCw, Loader2, CheckCircle2 } from "lucide-react";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { useBudget } from "./BudgetContext";
import { useCurrentUserRole } from "@/lib/auth";

const INITIAL_PASSWORD = "ATGC26";

type AuthorizedUser = {
  id: string;
  name: string;
  email: string;
  must_change_password: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export function SettingsPanel() {
  const { user, addToast, askConfirmation } = useBudget();
  const { isAdmin, loading: roleLoading } = useCurrentUserRole();
  const [users, setUsers] = useState<AuthorizedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  async function loadUsers() {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("authorized_users")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("Erro ao carregar usuários autorizados:", error.message || error, { details: error.details, hint: error.hint, code: error.code });
      addToast(`Não foi possível carregar a lista de usuários: ${error.message || ""}`, "error");
    } else {
      setUsers((data as AuthorizedUser[]) ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleAddUser(event: React.FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    const email = newEmail.trim().toLowerCase();

    if (!name || !email) {
      addToast("Informe nome e e-mail.", "warning");
      return;
    }
    if (!email.includes("@")) {
      addToast("E-mail inválido.", "warning");
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      addToast("Este e-mail já está autorizado.", "warning");
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      addToast("Conexão com Supabase indisponível.", "error");
      return;
    }

    setCreating(true);
    try {
      const { error: authError } = await supabase.auth.signUp({
        email,
        password: INITIAL_PASSWORD,
      });

      if (authError && !/registered|already/i.test(authError.message)) {
        addToast(authError.message || "Erro ao criar conta de autenticação.", "error");
        setCreating(false);
        return;
      }

      const { error: insertError } = await supabase.from("authorized_users").insert({
        name,
        email,
        must_change_password: true,
        active: true,
        created_by: user?.id ?? null,
      });

      if (insertError) {
        addToast(insertError.message || "Erro ao registrar usuário autorizado.", "error");
      } else {
        addToast(`${name} cadastrado. Senha inicial: ${INITIAL_PASSWORD}`, "success");
        setNewName("");
        setNewEmail("");
        await loadUsers();
      }
    } catch (err) {
      console.error(err);
      addToast("Erro de comunicação ao cadastrar usuário.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleResetPassword(target: AuthorizedUser) {
    askConfirmation(
      "Resetar senha",
      `Enviar e-mail de redefinição de senha para ${target.email}? O usuário receberá um link para criar uma nova senha.`,
      async () => {
        const supabase = getBrowserSupabaseClient();
        if (!supabase) {
          addToast("Conexão com Supabase indisponível.", "error");
          return;
        }
        const { error } = await supabase.auth.resetPasswordForEmail(target.email, {
          redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        });
        if (error) {
          addToast(error.message || "Erro ao enviar redefinição.", "error");
          return;
        }
        await supabase
          .from("authorized_users")
          .update({ must_change_password: true })
          .eq("id", target.id);
        addToast(`E-mail de redefinição enviado para ${target.email}.`, "success");
        await loadUsers();
      },
    );
  }

  async function handleResetToInitial(target: AuthorizedUser) {
    askConfirmation(
      "Marcar para senha padrão",
      `Marcar ${target.name} para usar a senha inicial ${INITIAL_PASSWORD} no próximo acesso? (use esta opção quando não puder enviar e-mail de redefinição).`,
      async () => {
        const supabase = getBrowserSupabaseClient();
        if (!supabase) return;
        const { error } = await supabase
          .from("authorized_users")
          .update({ must_change_password: true })
          .eq("id", target.id);
        if (error) {
          addToast(error.message || "Erro ao atualizar usuário.", "error");
          return;
        }
        addToast(`${target.name} marcado para reconfigurar senha definitiva.`, "success");
        await loadUsers();
      },
    );
  }

  async function handleRemoveUser(target: AuthorizedUser) {
    askConfirmation(
      "Remover usuário autorizado",
      `Remover ${target.name} (${target.email}) da lista de usuários autorizados? Esta ação não exclui a conta de autenticação no Supabase.`,
      async () => {
        const supabase = getBrowserSupabaseClient();
        if (!supabase) return;
        const { error } = await supabase.from("authorized_users").delete().eq("id", target.id);
        if (error) {
          addToast(error.message || "Erro ao remover usuário.", "error");
          return;
        }
        addToast(`${target.name} removido da lista.`, "success");
        await loadUsers();
      },
    );
  }

  async function handleToggleActive(target: AuthorizedUser) {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase
      .from("authorized_users")
      .update({ active: !target.active })
      .eq("id", target.id);
    if (error) {
      addToast(error.message || "Erro ao atualizar usuário.", "error");
      return;
    }
    addToast(`${target.name} ${!target.active ? "reativado" : "desativado"}.`, "success");
    await loadUsers();
  }

  async function handleChangeOwnPassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < 6) {
      addToast("A senha deve ter ao menos 6 caracteres.", "warning");
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast("As senhas digitadas não coincidem.", "warning");
      return;
    }
    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      addToast("Conexão com Supabase indisponível.", "error");
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        addToast(error.message || "Erro ao atualizar senha.", "error");
        return;
      }

      const own = users.find((u) => u.email.toLowerCase() === (user?.email ?? "").toLowerCase());
      if (own) {
        await supabase
          .from("authorized_users")
          .update({ must_change_password: false })
          .eq("id", own.id);
      }

      addToast("Senha definitiva atualizada com sucesso!", "success");
      setNewPassword("");
      setConfirmPassword("");
      await loadUsers();
    } finally {
      setChangingPassword(false);
    }
  }

  const currentRecord = users.find((u) => u.email.toLowerCase() === (user?.email ?? "").toLowerCase());

  return (
    <div className="settings-panel">
      <div className="module-header">
        <div>
          <h2>Configurações · Painel de Controle</h2>
          <p>
            Gerencie pessoas autorizadas a acessar o sistema, envie redefinição de senha e cadastre sua senha
            definitiva. Novos usuários iniciam com a senha padrão <strong>{INITIAL_PASSWORD}</strong> e devem
            cadastrar uma senha pessoal no primeiro acesso.
          </p>
        </div>
        <button className="button secondary" type="button" onClick={loadUsers} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Atualizar
        </button>
      </div>

      {currentRecord?.must_change_password && (
        <div className="notice warning settings-alert">
          <ShieldCheck size={16} />
          <span>
            Você ainda está usando a senha padrão. Cadastre uma senha definitiva abaixo para concluir seu acesso.
          </span>
        </div>
      )}

      <section className="settings-section">
        <h3><Lock size={16} /> Minha senha definitiva</h3>
        <form className="settings-password-form" onSubmit={handleChangeOwnPassword}>
          <label>
            Nova senha
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
              minLength={6}
              required
              disabled={changingPassword}
            />
          </label>
          <label>
            Confirmar nova senha
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
              disabled={changingPassword}
            />
          </label>
          <button className="button primary" type="submit" disabled={changingPassword}>
            {changingPassword ? <><Loader2 size={14} className="spin" /> Salvando...</> : <><CheckCircle2 size={14} /> Salvar senha definitiva</>}
          </button>
        </form>
      </section>

      {isAdmin && (
        <section className="settings-section">
          <h3><UserPlus size={16} /> Cadastrar novo usuário autorizado</h3>
          <form className="settings-add-form" onSubmit={handleAddUser}>
            <label>
              Nome completo
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex.: Maria da Silva"
                required
                disabled={creating}
              />
            </label>
            <label>
              E-mail
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="nome@dominio.com"
                required
                disabled={creating}
              />
            </label>
            <button className="button primary" type="submit" disabled={creating}>
              {creating ? <><Loader2 size={14} className="spin" /> Cadastrando...</> : <><UserPlus size={14} /> Cadastrar</>}
            </button>
          </form>
          <small className="muted">
            O novo usuário será criado com a senha inicial <strong>{INITIAL_PASSWORD}</strong> e deverá cadastrar
            uma senha definitiva no primeiro acesso.
          </small>
        </section>
      )}

      <section className="settings-section">
        <h3>
          <Users size={16} /> Usuários autorizados ({users.length})
          {!isAdmin && !roleLoading && (
            <span className="settings-readonly-badge"><Lock size={12} /> somente leitura</span>
          )}
        </h3>
        {loading ? (
          <div className="settings-loading"><Loader2 size={18} className="spin" /> Carregando...</div>
        ) : users.length === 0 ? (
          <div className="empty-state">Nenhum usuário autorizado cadastrado.</div>
        ) : (
          <div className="settings-user-table">
            <div className={`settings-user-head ${isAdmin ? "" : "settings-user-head--readonly"}`}>
              <span>Nome</span>
              <span>E-mail</span>
              <span>Situação</span>
              {isAdmin && <span>Ações</span>}
            </div>
            {users.map((u) => (
              <div key={u.id} className={`settings-user-row ${u.active ? "" : "inactive"} ${isAdmin ? "" : "settings-user-row--readonly"}`}>
                <span><strong>{u.name}</strong></span>
                <span><Mail size={12} /> {u.email}</span>
                <span className="settings-user-status">
                  {u.must_change_password ? (
                    <em className="status-pending">Senha padrão pendente</em>
                  ) : (
                    <em className="status-ok"><CheckCircle2 size={12} /> Senha definitiva</em>
                  )}
                  {!u.active && <em className="status-inactive">Inativo</em>}
                </span>
                {isAdmin && (
                  <span className="settings-user-actions">
                    <button className="button secondary small" type="button" onClick={() => handleResetPassword(u)} title="Enviar e-mail de redefinição">
                      <KeyRound size={12} /> Resetar
                    </button>
                    <button className="button secondary small" type="button" onClick={() => handleResetToInitial(u)} title="Marcar para usar senha padrão ATGC26">
                      <ShieldCheck size={12} /> Senha padrão
                    </button>
                    <button className="button secondary small" type="button" onClick={() => handleToggleActive(u)}>
                      {u.active ? "Desativar" : "Ativar"}
                    </button>
                    <button className="button danger small" type="button" onClick={() => handleRemoveUser(u)}>
                      <Trash2 size={12} /> Remover
                    </button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <style jsx>{`
        .settings-panel {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .settings-alert {
          align-items: center;
          display: flex;
          gap: 8px;
        }
        .settings-section {
          background: #ffffff;
          border: 1px solid var(--line);
          border-radius: var(--radius-md);
          padding: 20px;
          box-shadow: var(--shadow-sm);
          transition: box-shadow 0.2s ease;
        }
        .settings-section:hover {
          box-shadow: var(--shadow-md);
        }
        .settings-section h3 {
          align-items: center;
          color: var(--atgc-blue);
          display: flex;
          font-size: 15px;
          font-weight: 700;
          gap: 8px;
          margin: 0 0 16px;
          letter-spacing: -0.01em;
        }
        .settings-password-form,
        .settings-add-form {
          align-items: end;
          display: grid;
          gap: 12px;
          grid-template-columns: 1fr 1fr auto;
        }
        .settings-password-form label,
        .settings-add-form label {
          display: flex;
          flex-direction: column;
          font-size: var(--font-xs);
          font-weight: 600;
          gap: 5px;
        }
        .settings-password-form input,
        .settings-add-form input {
          border: 1px solid #cbd5e1;
          border-radius: var(--radius-sm);
          font-size: var(--font-sm);
          padding: 8px 12px;
          min-height: 38px;
        }
        .muted {
          color: var(--muted);
          display: block;
          font-size: 11px;
          margin-top: 6px;
        }
        .settings-user-table {
          display: flex;
          flex-direction: column;
          gap: 1px;
          border: 1px solid var(--line);
          border-radius: var(--radius-sm);
          overflow: hidden;
          box-shadow: var(--shadow-sm);
        }
        .settings-user-head,
        .settings-user-row {
          align-items: center;
          display: grid;
          gap: 12px;
          grid-template-columns: 1.5fr 2fr 1.2fr 2.2fr;
          padding: 10px 14px;
        }
        .settings-user-head--readonly,
        .settings-user-row--readonly {
          grid-template-columns: 1.5fr 2fr 1.2fr;
        }
        .settings-readonly-badge {
          align-items: center;
          background: var(--warning-light);
          border: 1px solid rgba(245, 158, 11, 0.25);
          border-radius: 9999px;
          color: #b45309;
          display: inline-flex;
          font-size: 10px;
          font-weight: 700;
          gap: 4px;
          margin-left: 8px;
          padding: 3px 10px;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          vertical-align: middle;
        }
        .settings-user-head {
          background: #f1f5f9;
          color: var(--ink-secondary);
          font-size: var(--font-xs);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }
        .settings-user-row {
          background: #ffffff;
          border-bottom: 1px solid var(--line);
          font-size: var(--font-sm);
          transition: background-color 0.15s ease;
        }
        .settings-user-row:hover {
          background-color: #f8fafc;
        }
        .settings-user-row:last-child {
          border-bottom: none;
        }
        .settings-user-row.inactive {
          opacity: 0.55;
        }
        .settings-user-status {
          display: flex;
          flex-direction: column;
          font-style: normal;
          gap: 2px;
        }
        .settings-user-status em {
          font-size: 11px;
          font-style: normal;
        }
        .status-pending { color: #b45309; font-weight: 600; }
        .status-ok { align-items: center; color: var(--success); display: inline-flex; gap: 4px; font-weight: 600; }
        .status-inactive { color: var(--danger); font-weight: 600; }
        .settings-user-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          justify-content: flex-end;
        }
        .button.small {
          font-size: 11px;
          padding: 5px 10px;
          min-height: 30px;
        }
        .button.danger {
          background: var(--danger);
          border-color: var(--danger);
          color: white;
        }
        .button.danger:hover:not(:disabled) {
          background: #dc2626;
          border-color: #dc2626;
        }
        .settings-loading {
          align-items: center;
          color: var(--muted);
          display: flex;
          gap: 8px;
          padding: 16px 0;
          font-weight: 500;
        }
        .spin { animation: settings-spin 1s linear infinite; }
        @keyframes settings-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (max-width: 880px) {
          .settings-password-form,
          .settings-add-form,
          .settings-user-head,
          .settings-user-row {
            grid-template-columns: 1fr;
            gap: 10px;
          }
          .settings-user-actions {
            justify-content: flex-start;
          }
        }
      `}</style>
    </div>
  );
}
