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

  const handleLogout = () => {
    setToken('');
    onStatusChange(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md overflow-hidden rounded-xl border border-fd-border bg-fd-popover text-fd-popover-foreground shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-fd-border px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4 text-fd-primary" />
            <span>{unlocked ? '管理权限已解锁' : '解锁管理权限'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="inline-flex size-7 items-center justify-center rounded-md text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-fd-muted-foreground">
            浏览全部知识库内容无需登录。新增、编辑或删除 Skill 与术语需要服务端配置的{' '}
            <code className="rounded border border-fd-border bg-fd-muted px-1 py-0.5 text-[11px]">
              ADMIN_TOKEN
            </code>
            ，Token 仅保存在当前浏览器本地存储。
          </p>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fd-foreground">Bearer Token</span>
            <input
              type="password"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="粘贴 ADMIN_TOKEN"
              className="w-full rounded-lg border border-fd-border bg-fd-background px-3 py-2 text-sm outline-none transition focus:border-fd-primary focus:ring-2 focus:ring-fd-primary/20"
            />
          </label>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {unlocked && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-fd-border px-3 py-1.5 text-xs font-medium text-fd-muted-foreground transition hover:bg-fd-accent hover:text-fd-foreground"
              >
                <LogOut className="size-3.5" />
                退出管理
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center rounded-lg bg-fd-primary px-4 py-1.5 text-xs font-semibold text-fd-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {loading ? '验证中...' : '验证并解锁'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
