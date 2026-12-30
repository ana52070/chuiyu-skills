import { useEffect, useState, type FormEvent } from 'react';
import { Lock, LogOut, X } from 'lucide-react';
import { api, getToken, setToken } from '../lib/api';

interface AuthModalProps {
  open: boolean;
  unlocked: boolean;
  onClose: () => void;
  onStatusChange: (unlocked: boolean) => void;
}

export function AuthModal({ open, unlocked, onClose, onStatusChange }: AuthModalProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTokenInput(getToken());
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setToken(tokenInput);
    try {
      await api.verifyAuth();
      onStatusChange(true);
      onClose();
    } catch (err) {
      setToken('');
      onStatusChange(false);
      setError(err instanceof Error ? err.message : '验证失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-line-strong bg-bg-elevated text-fg shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4 text-brand" />
            <span>{unlocked ? '管理权限已解锁' : '解锁管理权限'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="inline-flex size-7 items-center justify-center rounded-md text-fg-soft transition hover:bg-bg-subtle hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-fg-muted">
            浏览全部内容与玩转动画无需登录。新增、编辑或删除条目需输入服务端配置的{' '}
            <code className="rounded border border-line bg-bg-subtle px-1 py-0.5 text-[11px]">ADMIN_TOKEN</code>
            （仅保存在本地浏览器）。
          </p>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg">Bearer Token</span>
            <input
              type="password"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="粘贴 ADMIN_TOKEN"
              className="w-full rounded-xl border border-line bg-bg-base px-3.5 py-2.5 text-sm text-fg outline-none transition focus:border-brand focus:ring-2 focus:ring-indigo-500/20"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-400">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {unlocked && (
              <button
                type="button"
                onClick={() => {
                  setToken('');
                  onStatusChange(false);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-medium text-fg-muted transition hover:bg-bg-subtle hover:text-fg"
              >
                <LogOut className="size-3.5" />
                退出管理
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center rounded-xl bg-indigo-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-60"
            >
              {loading ? '验证中...' : '验证并解锁'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
