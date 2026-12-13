/** Small shared building blocks for the account / community windows. */
import React from 'react';
import { Globe2, Lock, Users, X } from 'lucide-react';
import { PrivacyLevel } from '../../types';

export const PRIVACY_CHOICES: Array<{ id: PrivacyLevel; label: string; icon: React.ReactNode }> = [
  { id: 'only_me', label: 'أنا فقط', icon: <Lock className="w-3 h-3" /> },
  { id: 'friends', label: 'الأصدقاء', icon: <Users className="w-3 h-3" /> },
  { id: 'public', label: 'العامة', icon: <Globe2 className="w-3 h-3" /> },
];

interface ModalProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  icon?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ title, subtitle, onClose, children, wide, icon }) => (
  <div
    dir="rtl"
    role="dialog"
    aria-modal="true"
    aria-label={title}
    className="fixed inset-0 z-[60] bg-[#141311]/40 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    onClick={onClose}
  >
    <div
      className={`w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} bg-[#FAF9F6] dark:bg-[#191816] text-[#1A1917] dark:text-[#F3EFE6] border border-[#E5E1D8] dark:border-[#2C2A26] rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-4 pb-3 border-b border-[#E5E1D8] dark:border-[#2C2A26]">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="w-8 h-8 rounded-xl bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] flex items-center justify-center shrink-0">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-bold font-alexandria truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-[#5E584F] dark:text-[#A59D90] truncate">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="w-7 h-7 rounded-full bg-[#EFECE5] dark:bg-[#24211D] flex items-center justify-center cursor-pointer hover:opacity-80"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">{children}</div>
    </div>
  </div>
);

interface TabsProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  items: Array<{ id: T; label: string; icon?: React.ReactNode; badge?: number }>;
}

export function Tabs<T extends string>({ value, onChange, items }: TabsProps<T>) {
  return (
    <div
      className="grid gap-1 p-1 rounded-xl bg-[#EFECE5] dark:bg-[#24211D]"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-pressed={active}
            className={`relative py-1.5 px-2 rounded-lg text-xs font-alexandria flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              active
                ? 'bg-[#FFFFFF] dark:bg-[#191816] font-bold text-[#964112] dark:text-[#C5A572] shadow-sm'
                : 'text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
            {!!t.badge && (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#B42318] text-white text-[9px] font-bold leading-4">
                {t.badge > 9 ? '9+' : t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`rounded-2xl bg-[#FFFFFF] dark:bg-[#211F1B] border border-[#E5E1D8] dark:border-[#2C2A26] p-3 space-y-2.5 ${className}`}>
    {children}
  </div>
);

export const Notice: React.FC<{ ok?: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <div
    role="status"
    className={`p-2 rounded-xl text-xs font-alexandria font-semibold text-center ${
      ok
        ? 'bg-[#E4EFEA] text-[#1F4E37] dark:bg-[#1E3329] dark:text-[#A8D5BC]'
        : 'bg-[#F6ECEE] text-[#8E2F3C] dark:bg-[#3A2226] dark:text-[#F2B8C0]'
    }`}
  >
    {children}
  </div>
);

interface PrivacyPickerProps {
  value: PrivacyLevel;
  onChange: (v: PrivacyLevel) => void;
  disabled?: boolean;
  compact?: boolean;
}

export const PrivacyPicker: React.FC<PrivacyPickerProps> = ({ value, onChange, disabled, compact }) => (
  <div className="grid grid-cols-3 gap-1">
    {PRIVACY_CHOICES.map((c) => {
      const active = c.id === value;
      return (
        <button
          key={c.id}
          type="button"
          disabled={disabled}
          onClick={() => onChange(c.id)}
          aria-pressed={active}
          className={`${compact ? 'py-1 text-[10px]' : 'py-1.5 text-xs'} rounded-lg font-alexandria flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
            active
              ? 'bg-[#964112] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] font-bold'
              : 'bg-[#F6F4EF] dark:bg-[#191816] text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
          }`}
        >
          {c.icon}
          <span>{c.label}</span>
        </button>
      );
    })}
  </div>
);

/** A flag (hashtag) chip: the "#" is replaced by a small flag. */
export const FlagChip: React.FC<{ label: string; closed?: boolean; onRemove?: () => void; onClick?: () => void }> = ({
  label,
  closed,
  onRemove,
  onClick,
}) => (
  <span
    onClick={onClick}
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-alexandria font-bold border ${
      closed
        ? 'bg-[#EFECE5] dark:bg-[#24211D] text-[#8A8378] border-[#E5E1D8] dark:border-[#2C2A26]'
        : 'bg-[#FBF1E6] dark:bg-[#33261A] text-[#964112] dark:text-[#E2B985] border-[#E8CFB3] dark:border-[#5A4128]'
    } ${onClick ? 'cursor-pointer hover:opacity-85' : ''}`}
  >
    <FlagGlyph className="w-3 h-3" />
    <span>{label}</span>
    {onRemove && (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        aria-label={`إزالة ${label}`}
        className="opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="w-2.5 h-2.5" />
      </button>
    )}
  </span>
);

export const FlagGlyph: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M5 2.75a.75.75 0 0 1 .75.75v.6c1.7-.83 3.53-.73 5.35.07 1.7.75 3.36.83 5.12-.1a.75.75 0 0 1 1.1.66v9.12a.75.75 0 0 1-.39.66c-2.2 1.2-4.37 1.1-6.43.2-1.6-.7-3.18-.76-4.75.14v6.65a.75.75 0 0 1-1.5 0V3.5A.75.75 0 0 1 5 2.75Z" />
  </svg>
);
