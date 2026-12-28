import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useDisplayMode } from '../../context/DisplayModeContext';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export default function Modal({ isOpen, onClose, title, subtitle, children }: ModalProps) {
  const { isCarMode, isDesktop } = useDisplayMode();

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const centered = isCarMode || isDesktop;

  return (
    <div
      className={`fixed inset-0 z-[60] flex ${
        centered ? 'items-center justify-center p-2.5 sm:p-4' : 'flex-col justify-end'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/80 animate-fade-in"
        onClick={onClose}
      />
      <div
        className={`relative bg-white dark:bg-[#120e0a] border border-stone-200 dark:border-[#3a2b1d] shadow-2xl flex flex-col overflow-hidden ${
          isCarMode
            ? 'w-[760px] max-w-[97vw] max-h-[416px] rounded-2xl animate-fade-in'
            : isDesktop
            ? 'w-full max-w-xl max-h-[88vh] rounded-2xl animate-fade-in'
            : 'w-full rounded-t-3xl animate-slide-up'
        }`}
        style={
          !centered
            ? {
                paddingBottom: 'env(safe-area-inset-bottom, 12px)',
                maxHeight: 'calc(100vh - env(safe-area-inset-top, 0px) - 24px)',
              }
            : undefined
        }
      >
        {!centered && (
          <div className="flex justify-center pt-2.5 pb-1 flex-shrink-0">
            <div className="w-10 h-1 rounded-full bg-stone-300 dark:bg-[#3a2b1d]" />
          </div>
        )}
        <div
          className={`flex items-center justify-between border-b border-stone-200 dark:border-[#302317] flex-shrink-0 ${
            isCarMode ? 'px-4 py-2' : 'px-5 py-3'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-base font-bold text-stone-900 dark:text-amber-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] font-mono text-ios-blue truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-[#1a140f] dark:border dark:border-[#3a2b1d] flex items-center justify-center flex-shrink-0 active:opacity-70"
          >
            <X size={18} className="text-stone-600 dark:text-amber-200" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden scroll-area">{children}</div>
      </div>
    </div>
  );
}
