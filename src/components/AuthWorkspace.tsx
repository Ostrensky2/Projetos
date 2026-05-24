"use client";

import { useState } from "react";
import Image from "next/image";
import { getBrowserSupabaseClient } from "@/lib/supabase";
import { useBudget } from "./BudgetContext";
import { Lock, Mail, Key, UserPlus, LogIn, Loader2 } from "lucide-react";
import { Button } from "./ui";

function getUserDisplayName(email: string): string {
  const e = email.trim().toLowerCase();
  if (e === "ostrensky@ufpr.br") return "Antonio Ostrensky";
  if (e === "aline.horo@yahoo.com.br") return "Aline Horodesky";
  if (e === "marcio.pie@gmail.com") return "Marcio Roberto Pie";
  if (e === "ottomader@gmail.com") return "Otto Samuel Mäder Netto";
  return "";
}

export function AuthWorkspace() {
  const { addToast } = useBudget();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [teamKey, setTeamKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Estados especiais de primeiro acesso
  const [isFirstAccessChange, setIsFirstAccessChange] = useState(false);
  const [isFirstAccessRegister, setIsFirstAccessRegister] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      addToast("Preencha todos os campos.", "warning");
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) {
      addToast("Conexão com o Supabase indisponível.", "error");
      return;
    }

    const displayName = getUserDisplayName(email);
    const isDefaultUser = displayName !== "";

    setLoading(true);
    try {
      if (isLogin) {
        // Cenário: Login com a senha padrão temporária ATGC26 para os 4 usuários padrão
        if (isDefaultUser && password === "ATGC26") {
          // Tenta logar primeiro para ver se a conta já foi pré-criada pelo administrador no Supabase
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password: "ATGC26",
          });

          if (!error && data.session) {
            // Conta já pré-criada no Supabase! Prossegue para atualização obrigatória de senha
            setIsFirstAccessChange(true);
            addToast("Primeiro acesso autorizado! Crie sua nova senha definitiva.", "info");
          } else {
            // Conta não criada no Supabase ainda: direciona para registrar com a senha definitiva na hora
            setIsFirstAccessRegister(true);
            addToast("Primeiro acesso detectado! Digite sua nova senha definitiva para ativar sua conta.", "info");
          }
          setLoading(false);
          return;
        }

        // Login padrão com senha definitiva
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          addToast(error.message || "Erro ao realizar login.", "error");
        } else {
          addToast("Bem-vindo de volta!", "success");
        }
      } else {
        // Fluxo de cadastro manual para outros e-mails
        if (teamKey !== "ATGC26") {
          addToast("Chave de Entrada da Equipe inválida. Use a chave padrão da equipe.", "error");
          setLoading(false);
          return;
        }

        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) {
          if (error.status === 429 || error.message.toLowerCase().includes("rate limit")) {
            addToast("Limite de cadastros excedido (Erro 429). Aumente o limite 'Signups per hour' no painel do Supabase.", "error");
          } else {
            addToast(error.message || "Erro ao criar conta.", "error");
          }
        } else {
          addToast("Conta criada com sucesso com sua senha definitiva! Prossiga com o login.", "success");
          setIsLogin(true);
          setPassword("");
        }
      }
    } catch (err: any) {
      console.error(err);
      addToast("Erro de comunicação com o servidor.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Submissão de atualização de senha (quando logado com ATGC26)
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast("A senha definitiva deve ter pelo menos 6 caracteres.", "warning");
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        addToast(error.message || "Erro ao atualizar senha.", "error");
      } else {
        addToast("Senha pessoal definitiva registrada com sucesso! Acesso liberado.", "success");
        setIsFirstAccessChange(false);
      }
    } catch (err) {
      console.error(err);
      addToast("Erro ao conectar com servidor.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Submissão de cadastro em primeiro acesso (quando a conta não existia no banco)
  const handleRegisterFirstTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast("A senha definitiva deve ter pelo menos 6 caracteres.", "warning");
      return;
    }

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password: newPassword,
      });
      if (error) {
        if (error.status === 429 || error.message.toLowerCase().includes("rate limit")) {
          addToast("Limite de cadastros excedido (Erro 429). Aumente o limite 'Signups per hour' no painel do Supabase.", "error");
        } else {
          addToast(error.message || "Erro ao registrar senha definitiva.", "error");
        }
      } else {
        addToast("Senha definitiva registrada e conta criada com sucesso! Faça login abaixo.", "success");
        setIsFirstAccessRegister(false);
        setIsLogin(true);
        setPassword("");
      }
    } catch (err) {
      console.error(err);
      addToast("Erro ao registrar no Supabase.", "error");
    } finally {
      setLoading(false);
    }
  };

  const displayName = getUserDisplayName(email);

  // RENDERIZAÇÃO 1: Tela de troca de senha (usuário pré-existente logado com ATGC26)
  if (isFirstAccessChange) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <Image src="/ATGC_final.svg" alt="ATGC Logo" width={80} height={80} priority className="auth-logo" />
            <h2>Olá, {displayName || "Membro ATGC"}!</h2>
            <p>Seu primeiro acesso com a chave temporária <strong>ATGC26</strong> foi autorizado.</p>
          </div>
          <form onSubmit={handleUpdatePassword} className="auth-form">
            <label>
              <span className="auth-field-label">Defina sua nova Senha Definitiva</span>
              <div className="auth-input-wrapper">
                <Key className="auth-icon" size={16} />
                <input
                  type="password"
                  placeholder="Mínimo 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </label>
            <Button type="submit" variant="primary" className="auth-submit" disabled={loading}>
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Gravar Senha Definitiva"}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // RENDERIZAÇÃO 2: Tela de cadastro automático (primeiro acesso de e-mail padrão não criado no banco)
  if (isFirstAccessRegister) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <Image src="/ATGC_final.svg" alt="ATGC Logo" width={80} height={80} priority className="auth-logo" />
            <h2>Ativar Conta de {displayName || "Membro ATGC"}</h2>
            <p>Confirmamos a liberação do seu primeiro acesso. Digite a sua senha pessoal definitiva abaixo.</p>
          </div>
          <form onSubmit={handleRegisterFirstTime} className="auth-form">
            <label>
              <span className="auth-field-label">Cadastrar Senha Pessoal Definitiva</span>
              <div className="auth-input-wrapper">
                <Key className="auth-icon" size={16} />
                <input
                  type="password"
                  placeholder="Mínimo 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </label>
            <Button type="submit" variant="primary" className="auth-submit" disabled={loading}>
              {loading ? <Loader2 className="animate-spin" size={18} /> : "Ativar e Criar Conta"}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  // RENDERIZAÇÃO 3: Tela de Login e Cadastro Padrão
  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <Image src="/ATGC_final.svg" alt="ATGC Logo" width={80} height={80} priority className="auth-logo" />
          <h2>ATGC Orçamentos</h2>
          <p>Faça login ou cadastre-se para acessar a área operacional de orçamento e catalogação.</p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={isLogin ? "active" : ""}
            onClick={() => setIsLogin(true)}
          >
            <LogIn size={16} /> Entrar
          </button>
          <button
            type="button"
            className={!isLogin ? "active" : ""}
            onClick={() => setIsLogin(false)}
          >
            <UserPlus size={16} /> Criar Conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>
            <span className="auth-field-label">E-mail corporativo</span>
            <div className="auth-input-wrapper">
              <Mail className="auth-icon" size={16} />
              <input
                type="email"
                placeholder="nome@atgc.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>
          </label>

          {!isLogin && (
            <label>
              <span className="auth-field-label">Chave de Entrada da Equipe</span>
              <div className="auth-input-wrapper">
                <Lock className="auth-icon" size={16} />
                <input
                  type="password"
                  placeholder="Senha padrão de entrada da equipe (ATGC26)"
                  value={teamKey}
                  onChange={(e) => setTeamKey(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            </label>
          )}

          <label>
            <span className="auth-field-label">{isLogin ? "Senha de acesso" : "Senha pessoal definitiva"}</span>
            <div className="auth-input-wrapper">
              <Key className="auth-icon" size={16} />
              <input
                type="password"
                placeholder={isLogin ? "Sua senha (ou ATGC26 no primeiro acesso)" : "••••••••"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
          </label>

          <Button type="submit" variant="primary" className="auth-submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} /> Processando...
              </>
            ) : isLogin ? (
              <>
                <Lock size={16} /> Entrar no Sistema
              </>
            ) : (
              <>
                <UserPlus size={16} /> Cadastrar Nova Conta
              </>
            )}
          </Button>
        </form>
      </div>

      <style jsx global>{`
        .auth-container {
          align-items: center;
          background: radial-gradient(circle at 10% 20%, rgba(0, 134, 150, 0.08) 0%, transparent 45%), var(--bg);
          display: flex;
          justify-content: center;
          min-height: 100vh;
          padding: 20px;
        }

        .auth-card {
          background: #ffffff;
          border: 1px solid var(--line);
          border-radius: var(--radius-lg);
          box-shadow: var(--shadow-xl);
          max-width: 420px;
          padding: 36px 30px;
          width: 100%;
          transition: box-shadow 0.25s ease;
        }

        .auth-card:hover {
          box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.15);
        }

        .auth-header {
          text-align: center;
          margin-bottom: 24px;
        }

        .auth-logo {
          margin: 0 auto 12px;
          filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.03));
        }

        .auth-header h2 {
          color: var(--atgc-blue);
          font-size: 24px;
          font-weight: 700;
          margin: 0;
          letter-spacing: -0.02em;
        }

        .auth-header p {
          color: var(--muted);
          font-size: 13px;
          line-height: 1.4;
          margin: 8px 0 0;
          font-weight: 500;
        }

        .auth-tabs {
          border-bottom: 1px solid var(--line);
          display: flex;
          gap: 4px;
          margin-bottom: 24px;
        }

        .auth-tabs button {
          align-items: center;
          background: none;
          border: none;
          border-bottom: 2px solid transparent;
          color: var(--muted);
          display: flex;
          font-size: 14px;
          font-weight: 500;
          gap: 6px;
          flex: 1;
          justify-content: center;
          padding: 12px;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .auth-tabs button:hover {
          color: var(--ink);
          background: var(--surface-hover);
          border-radius: var(--radius-sm) var(--radius-sm) 0 0;
        }

        .auth-tabs button.active {
          border-bottom-color: var(--atgc-teal);
          color: var(--atgc-teal);
          font-weight: 600;
        }

        .auth-form {
          display: grid;
          gap: 16px;
        }

        .auth-field-label {
          font-size: 11px;
          font-weight: 600;
          color: var(--ink-secondary);
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }

        .auth-input-wrapper {
          position: relative;
        }

        .auth-icon {
          color: var(--muted);
          left: 12px;
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
        }

        .auth-input-wrapper input {
          padding-left: 38px !important;
          min-height: 38px !important;
        }

        .auth-submit {
          font-weight: 600;
          margin-top: 10px;
          min-height: 40px !important;
          width: 100%;
        }

        .animate-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
