import React, { useState } from 'react';
import {
  Bookmark,
  Database,
  Eye,
  FileCode2,
  FolderGit2,
  Moon,
  Plus,
  Shield,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ActiveTab, AppState, GanttMode, InputsSubTab, OutputsSubTab } from '../types';
import type { ViewPerspective } from './Header';

const BooksStackIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="4" y="4.5" width="4" height="15" rx="1.1" />
    <rect x="9.3" y="4.5" width="4" height="15" rx="1.1" />
    <path d="M14.6 5.1c0-.55.4-1.05.94-1.15l1.9-.34c.54-.1 1.07.27 1.16.81l2.22 12.66c.1.55-.27 1.07-.81 1.16l-1.9.34c-.54.1-1.07-.27-1.16-.81L14.6 5.1Z" />
  </svg>
);

const SahifaCardsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="4" y="6" width="4.4" height="10" rx="1.2" />
    <rect x="9.8" y="9" width="4.4" height="10" rx="1.2" />
    <rect x="15.6" y="4" width="4.4" height="10" rx="1.2" />
  </svg>
);

const MarqumBarsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="4" y="4" width="4.4" height="16" rx="1.3" />
    <rect x="9.8" y="8" width="4.4" height="12" rx="1.3" />
    <rect x="15.6" y="12" width="4.4" height="8" rx="1.3" />
  </svg>
);

const BookmarkLibraryIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.5 3.5h9a2 2 0 0 1 2 2v15.1c0 .7-.78 1.12-1.36.73L12 17.85l-5.14 3.48c-.58.39-1.36-.03-1.36-.73V5.5a2 2 0 0 1 2-2Z" />
  </svg>
);

const OpenMushafIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3.5" y="4.5" width="11.2" height="15" rx="2.1" />
    <rect x="16.2" y="4.5" width="4.3" height="15" rx="1.6" />
  </svg>
);

const MisbahaBeadsNavIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="12" cy="4.3" r="1.75" />
    <circle cx="15.8" cy="5.7" r="1.65" />
    <circle cx="17.8" cy="9.2" r="1.65" />
    <circle cx="16.6" cy="13.1" r="1.65" />
    <circle cx="8.2" cy="5.7" r="1.65" />
    <circle cx="6.2" cy="9.2" r="1.65" />
    <circle cx="7.4" cy="13.1" r="1.65" />
    <circle cx="12" cy="15.1" r="2.05" />
    <path d="M12 16.9 9.5 21.2h5L12 16.9Z" />
  </svg>
);

interface BottomNavProps {
  state: AppState;
  activeTab: ActiveTab;
  inputsSubTab: InputsSubTab;
  outputsSubTab: OutputsSubTab;
  sahifaMode: GanttMode;
  onChangeSahifaMode: (mode: GanttMode) => void;
  onSelectInputs: (sub: InputsSubTab) => void;
  onSelectLibrary: () => void;
  onSelectOutputs: (sub: OutputsSubTab) => void;
  hasLamaData?: boolean;
  perspective: ViewPerspective;
  onChangePerspective: (next: ViewPerspective) => void;
  onToggleTheme: () => void;
  onOpenManualEntry: () => void;
  onJumpToBookmark: () => void;
  onOpenProfileModal: () => void;
  onOpenSettings: () => void;
  onOpenOwnerSync: () => void;
  onPrepareForGitHub: () => void;
  onExportAsHtml: () => void;
  isImmersive: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  state,
  activeTab,
  inputsSubTab,
  outputsSubTab,
  sahifaMode,
  onChangeSahifaMode,
  onSelectInputs,
  onSelectLibrary,
  onSelectOutputs,
  hasLamaData = false,
  perspective,
  onChangePerspective,
  onToggleTheme,
  onOpenManualEntry,
  onJumpToBookmark,
  onOpenProfileModal,
  onOpenSettings,
  onOpenOwnerSync,
  onPrepareForGitHub,
  onExportAsHtml,
  isImmersive,
}) => {
  const [showTools, setShowTools] = useState(false);

  if (isImmersive) return null;

  const isLibrary = activeTab === 'inputs';
  const isSahifa =
    activeTab === 'outputs' && (outputsSubTab === 'calendar' || outputsSubTab === 'goals');
  const isMarqum = activeTab === 'outputs' && outputsSubTab === 'stats';
  const isDarkMode = state.theme === 'dark';

  const librarySubItems: Array<{ id: InputsSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'duas', label: 'المحفوظات', icon: <BookmarkLibraryIcon className="w-3.5 h-3.5" /> },
    { id: 'quran', label: 'القرآن', icon: <OpenMushafIcon className="w-3.5 h-3.5" /> },
    { id: 'misbaha', label: 'المسبحة', icon: <MisbahaBeadsNavIcon className="w-3.5 h-3.5" /> },
  ];

  const sahifaScales: Array<{ id: GanttMode; label: string }> = [
    { id: 'daily', label: 'اليوم' },
    { id: 'monthly', label: 'الشهر' },
    { id: 'yearly', label: 'السنة' },
  ];

  return (
    <nav
      id="main-bottom-nav"
      aria-label="الشريط السفلي الرئيسي"
      className="relative sm:hidden shrink-0 bg-[#FAF9F6]/95 dark:bg-[#191816]/95 border-t border-[#E5E1D8] dark:border-[#2C2A26] backdrop-blur-xl px-3 py-1.5 z-50 pb-safe space-y-1"
    >
      {/* Floating Upward Utilities Popover (replaces Header.tsx) */}
      {showTools && (
        <div
          dir="rtl"
          className="absolute bottom-full left-3 right-3 mb-2 rounded-xl bg-[#FAF9F6] dark:bg-[#191816] border border-[#E5E1D8] dark:border-[#2C2A26] shadow-2xl p-2 flex items-center justify-center flex-wrap gap-1.5 z-50"
        >
          <button
            type="button"
            onClick={() => {
              onOpenManualEntry();
              setShowTools(false);
            }}
            data-tip="قراءة يدوية"
            data-tip-pos="top"
            aria-label="قراءة يدوية"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {state.savedBookmark && (
            <button
              type="button"
              onClick={() => {
                onJumpToBookmark();
                setShowTools(false);
              }}
              data-tip={`علامة المصحف (ص ${state.savedBookmark})`}
              data-tip-pos="top"
              aria-label={`علامة المصحف (ص ${state.savedBookmark})`}
              className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] flex items-center justify-center cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 fill-current" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onToggleTheme();
              setShowTools(false);
            }}
            data-tip={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            data-tip-pos="top"
            aria-label={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#C5A572] flex items-center justify-center cursor-pointer"
          >
            {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenProfileModal();
              setShowTools(false);
            }}
            data-tip={state.userName || 'البروفايل'}
            data-tip-pos="top"
            aria-label="البروفايل"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] flex items-center justify-center cursor-pointer"
          >
            <UserIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              setShowTools(false);
            }}
            data-tip="الإعدادات"
            data-tip-pos="top"
            aria-label="الإعدادات"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] flex items-center justify-center cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          {hasLamaData && (
            <button
              type="button"
              onClick={() => {
                onChangePerspective(perspective === 'lama' ? 'new_user' : 'lama');
                setShowTools(false);
              }}
              data-tip={perspective === 'lama' ? 'منظور مستخدم جديد' : 'ملف لمى'}
              data-tip-pos="top"
              aria-label="تبديل المنظور"
              className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] flex items-center justify-center cursor-pointer"
            >
              {perspective === 'lama' ? <Shield className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenOwnerSync();
              setShowTools(false);
            }}
            data-tip="البيانات والمزامنة المحلية"
            data-tip-pos="top"
            aria-label="البيانات والمزامنة المحلية"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1F4E37] dark:text-[#3D7A5A] flex items-center justify-center cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onPrepareForGitHub();
              setShowTools(false);
            }}
            data-tip="Prepare for GitHub"
            data-tip-pos="top"
            aria-label="Prepare for GitHub"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] flex items-center justify-center cursor-pointer"
          >
            <FolderGit2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onExportAsHtml();
              setShowTools(false);
            }}
            data-tip="Export as HTML"
            data-tip-pos="top"
            aria-label="Export as HTML"
            className="w-8 h-8 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] flex items-center justify-center cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTools(false)}
            data-tip="إغلاق"
            data-tip-pos="top"
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-[#EFECE5] dark:bg-[#24211D] text-[#5E584F] dark:text-[#A59D90] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Compact Contextual Sub-Row: Library icons OR Sahifa اليوم / الشهر / السنة */}
      {isLibrary && (
        <div className="max-w-xs mx-auto grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#EFECE5] dark:bg-[#24211D] border border-[#E5E1D8]/70 dark:border-[#2C2A26]">
          {librarySubItems.map((sub) => {
            const act = inputsSubTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectInputs(sub.id)}
                data-tip={sub.label}
                data-tip-pos="top"
                aria-label={sub.label}
                className={`h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                  act
                    ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
                    : 'text-[#5E584F] dark:text-[#A59D90]'
                }`}
              >
                {sub.icon}
              </button>
            );
          })}
        </div>
      )}

      {isSahifa && (
        <div className="max-w-xs mx-auto grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#EFECE5] dark:bg-[#24211D] border border-[#E5E1D8]/70 dark:border-[#2C2A26]">
          {sahifaScales.map((sc) => {
            const act = sahifaMode === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onChangeSahifaMode(sc.id)}
                aria-label={sc.label}
                className={`h-7 rounded-md flex items-center justify-center text-[11px] font-alexandria font-bold transition-colors cursor-pointer ${
                  act
                    ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
                    : 'text-[#5E584F] dark:text-[#A59D90]'
                }`}
              >
                {sc.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Primary Icon-Only Bar */}
      <div className="max-w-xs mx-auto grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EFECE5] dark:bg-[#24211D] border border-[#E5E1D8]/70 dark:border-[#2C2A26]">
        <button
          id="nav-library"
          type="button"
          onClick={onSelectLibrary}
          data-tip="المكتبة"
          data-tip-pos="top"
          aria-label="المكتبة"
          className={`h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isLibrary
              ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
              : 'text-[#5E584F] dark:text-[#A59D90]'
          }`}
        >
          <BooksStackIcon className="w-4 h-4 shrink-0" />
        </button>

        <button
          id="nav-sahifa"
          type="button"
          onClick={() => onSelectOutputs('calendar')}
          data-tip="صحيفة"
          data-tip-pos="top"
          aria-label="صحيفة"
          className={`h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isSahifa
              ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
              : 'text-[#5E584F] dark:text-[#A59D90]'
          }`}
        >
          <SahifaCardsIcon className="w-4 h-4 shrink-0" />
        </button>

        <button
          id="nav-marqum"
          type="button"
          onClick={() => onSelectOutputs('stats')}
          data-tip="مرقوم"
          data-tip-pos="top"
          aria-label="مرقوم"
          className={`h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isMarqum
              ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
              : 'text-[#5E584F] dark:text-[#A59D90]'
          }`}
        >
          <MarqumBarsIcon className="w-4 h-4 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setShowTools((v) => !v)}
          data-tip="أدوات"
          data-tip-pos="top"
          aria-label="أدوات"
          className={`h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            showTools
              ? 'bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311]'
              : 'text-[#5E584F] dark:text-[#A59D90]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </nav>
  );
};
