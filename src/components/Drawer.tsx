import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { usePresence } from '../fx';

/**
 * Ekranın sağından (telefonda alttan) kayarak açılan panel. Sayfanın neresinde
 * olunursa olsun görünür: body'ye taşınır, arkasını hafifçe karartır.
 * Esc, × ya da karartılmış alana tıklamak kapatır.
 */
export function Drawer({
  open,
  onClose,
  label,
  className = '',
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { mounted, closing } = usePresence(open, 220);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div className={`ss-root ${closing ? 'is-closing' : ''}`}>
      <div className="ss-backdrop" onClick={onClose} aria-hidden="true" />
      <aside className={`ss-panel ${className}`} role="dialog" aria-modal="true" aria-label={label}>
        <button type="button" className="ss-close" onClick={onClose} aria-label="Kapat" title="Kapat (Esc)">
          ×
        </button>
        {children}
      </aside>
    </div>,
    document.body,
  );
}
