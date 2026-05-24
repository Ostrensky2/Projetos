"use client";

import { useBudget } from "./BudgetContext";
import { X, CheckCircle, AlertTriangle, AlertCircle, Info, Trash2, HelpCircle } from "lucide-react";

export function ToastContainer() {
  const { toasts, removeToast } = useBudget();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => {
        const Icon = {
          success: CheckCircle,
          error: AlertCircle,
          warning: AlertTriangle,
          info: Info,
        }[toast.type];

        return (
          <div key={toast.id} className={`toast-card toast-${toast.type}`}>
            <Icon size={18} className="toast-icon" />
            <span className="toast-text">{toast.text}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => removeToast(toast.id)}
              aria-label="Fechar notificação"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}

      <style jsx global>{`
        .toast-container {
          bottom: 24px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          position: fixed;
          right: 24px;
          z-index: 9999;
        }

        .toast-card {
          align-items: center;
          animation: slideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
          display: flex;
          gap: 10px;
          max-width: 380px;
          padding: 12px 14px;
          width: 100%;
        }

        .toast-text {
          font-size: 13px;
          font-weight: 500;
          line-height: 1.4;
        }

        .toast-icon {
          flex-shrink: 0;
        }

        .toast-close {
          background: transparent;
          border: none;
          color: currentColor;
          cursor: pointer;
          display: flex;
          margin-left: auto;
          opacity: 0.6;
          padding: 2px;
        }

        .toast-close:hover {
          opacity: 1;
        }

        .toast-success {
          background: #ecfdf3;
          border: 1px solid #d3f9d8;
          color: #067647;
        }

        .toast-error {
          background: #fef3f2;
          border: 1px solid #fee4e2;
          color: #b42318;
        }

        .toast-warning {
          background: #fffaf0;
          border: 1px solid #ffe8cc;
          color: #b25e00;
        }

        .toast-info {
          background: #f0f9ff;
          border: 1px solid #e0f2fe;
          color: #026aa2;
        }

        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}

export function ConfirmModal() {
  const { confirmConfig, closeConfirmation } = useBudget();

  if (!confirmConfig || !confirmConfig.open) return null;

  return (
    <div className="confirm-backdrop">
      <div className="confirm-modal">
        <div className="confirm-header">
          <div className="confirm-icon-bg">
            <HelpCircle size={24} className="confirm-icon" />
          </div>
          <h3>{confirmConfig.title}</h3>
        </div>
        <p className="confirm-message">{confirmConfig.message}</p>
        <div className="confirm-footer">
          <button type="button" className="button secondary" onClick={closeConfirmation}>
            Cancelar
          </button>
          <button
            type="button"
            className="button primary confirm-btn-danger"
            onClick={confirmConfig.onConfirm}
          >
            Confirmar
          </button>
        </div>
      </div>

      <style jsx global>{`
        .confirm-backdrop {
          align-items: center;
          background: rgba(14, 42, 35, 0.45);
          backdrop-filter: blur(4px);
          display: flex;
          height: 100%;
          justify-content: center;
          left: 0;
          position: fixed;
          top: 0;
          width: 100%;
          z-index: 9998;
        }

        .confirm-modal {
          animation: modalAppear 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          background: #fff;
          border: 1px solid var(--line, #d7e3df);
          border-radius: 12px;
          box-shadow: 0 20px 48px rgba(14, 42, 35, 0.16);
          max-width: 440px;
          padding: 24px;
          width: 100%;
        }

        .confirm-header {
          align-items: center;
          display: flex;
          gap: 14px;
          margin-bottom: 12px;
        }

        .confirm-icon-bg {
          align-items: center;
          background: #fee4e2;
          border-radius: 50%;
          color: #b42318;
          display: flex;
          height: 42px;
          justify-content: center;
          width: 42px;
        }

        .confirm-modal h3 {
          color: var(--ink, #13221f);
          font-size: 18px;
          font-weight: 700;
          margin: 0;
        }

        .confirm-message {
          color: var(--muted, #64736e);
          font-size: 14px;
          line-height: 1.5;
          margin: 0 0 20px;
        }

        .confirm-footer {
          display: flex;
          gap: 8px;
          justify-content: flex-end;
        }

        .confirm-btn-danger {
          background: #d92d20 !important;
        }

        .confirm-btn-danger:hover {
          background: #b42318 !important;
        }

        @keyframes modalAppear {
          from {
            opacity: 0;
            transform: scale(0.96);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}
