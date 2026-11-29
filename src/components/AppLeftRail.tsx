import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  CalendarDays,
  Database,
  Eye,
  FileCode2,
  FolderGit2,
  Moon,
  Plus,
  Shield,
  SlidersHorizontal,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { ActiveTab, AppState, InputsSubTab, OutputsSubTab } from '../types';
import type { ViewPerspective } from './Header';
import type { StatsViewSection } from './StatsView';
import { useCloudSession } from '../cloud/CloudSession';
import { FlagGlyph } from './social/ui';

const BookmarkLibraryIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.5 3.5h9a2 2 0 0 1 2 2v15.1c0 .7-.78 1.12-1.36.73L12 17.85l-5.14 3.48c-.58.39-1.36-.03-1.36-.73V5.5a2 2 0 0 1 2-2Z" />
  </svg>
);

const OpenMushafIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3.5" y="4.5" width="11.2" height="15" rx="2.1" />
    <rect x="16.2" y="4.5" width="4.3" height="15" rx="1.6" />
  </svg>
);

const MisbahaBeadsNavIcon: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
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

const BTN =
  'w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] hover:border-[#C5A572] flex items-center justify-center transition-colors cursor-pointer shrink-0';

const Divider = () => <span className="w-4 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5 shrink-0" />;

interface AppLeftRailProps {
  state: AppState;
  activeTab: ActiveTab;
  inputsSubTab: InputsSubTab;
  outputsSubTab: OutputsSubTab;
  statsSection: StatsViewSection;
  onChangeStatsSection: (sec: StatsViewSection) => void;
  onJumpToPage: (pageNum: number) => void;
  hasLamaData?: boolean;
  perspective: ViewPerspective;
  onChangePerspective: (next: ViewPerspective) => void;
  onOpenOwnerSync: () => void;
  onPrepareForGitHub: () => void;
  onExportAsHtml: () => void;
  onJumpToBookmark: () => void;
  onToggleTheme: () => void;
  onSelectInputs: (sub: InputsSubTab) => void;
  onOpenManualEntry: () => void;
  onOpenProfileModal: () => void;
  onOpenSettings: () => void;
  /** Called with the DOM node where the active page renders its own tools. */
  onSlotRef: (el: HTMLDivElement | null) => void;
  onOpenNotifications: () => void;
  onOpenHalls: () => void;
  isImmersive: boolean;
}

/**
 * The single rail of the app, on the left edge of every page.
 * Order, top to bottom:
 *   1. Account (owner info)
 *   2. App settings (theme, general settings, data/export, perspective)
 *   3. Global navigation (quick add, page sub-sections, bookmark)
 *   4. The active page's own tools (rendered into the slot by <PageRail>)
 */
export const AppLeftRail: React.FC<AppLeftRailProps> = ({
  state,
  activeTab,
  inputsSubTab,
  outputsSubTab,
  statsSection,
  onChangeStatsSection,
  onJumpToPage,
  hasLamaData = false,
  perspective,
  onChangePerspective,
  onOpenOwnerSync,
  onPrepareForGitHub,
  onExportAsHtml,
  onJumpToBookmark,
  onToggleTheme,
  onSelectInputs,
  onOpenManualEntry,
  onOpenProfileModal,
  onOpenSettings,
  onSlotRef,
  onOpenNotifications,
  onOpenHalls,
  isImmersive,
}) => {
  const session = useCloudSession();
  const [showWorkspacePopover, setShowWorkspacePopover] = useState<boolean>(false);

  if (isImmersive) return null;

  const isDarkMode = state.theme === 'dark';
  const hasBookmark = !!state.savedBookmark;
  const isLibraryActive = activeTab === 'inputs';
  const isMarqumActive = activeTab === 'outputs' && outputsSubTab === 'stats';
  const activePageName = isLibraryActive ? 'مكتبة' : isMarqumActive ? 'مرقوم' : 'صحيفة';

  const userName = (session.profile?.name || state.userName || '').trim();
  const userCode = (session.profile?.code || state.userCode || '').trim();
  const signedIn = Boolean(session.profile);
  const initial = userName ? Array.from(userName)[0] : '؟';
  const accountTip = signedIn
    ? `${userName} · ${userCode}`
    : session.configured
    ? 'الحساب — احجز كودك أو ادخل به'
    : 'الحساب';

  const librarySubItems: Array<{ id: InputsSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'duas', label: 'المحفوظات', icon: <BookmarkLibraryIcon className="w-3 h-3" /> },
    { id: 'quran', label: 'القرآن', icon: <OpenMushafIcon className="w-3 h-3" /> },
    { id: 'misbaha', label: 'المسبحة', icon: <MisbahaBeadsNavIcon className="w-3 h-3" /> },
  ];

  const marqumSectionItems: Array<{ id: StatsViewSection; label: string; icon: React.ReactNode }> = [
    { id: 'charts', label: 'الرسوم البيانية', icon: <BarChart3 className="w-3 h-3" /> },
    { id: 'plans', label: 'تحليل الخطط', icon: <Target className="w-3 h-3" /> },
    { id: 'period', label: 'تقرير الفترة', icon: <CalendarDays className="w-3 h-3" /> },
  ];

  const subBtn = (active: boolean) =>
    `w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
      active
        ? 'bg-[#964112] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311]'
        : 'text-[#5E584F] dark:text-[#A59D90] hover:bg-[#FFFFFF] dark:hover:bg-[#191816] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
    }`;

  return (
    <aside
      aria-label="الشريط الجانبي"
      style={{ boxShadow: 'var(--pbr-shadow-rail, none)' }}
      className="relative flex flex-col items-center w-[40px] min-w-[40px] max-w-[40px] shrink-0 py-2 px-0.5 bg-[#FAF9F6] dark:bg-[#191816] border-r border-[#E5E1D8] dark:border-[#2C2A26] z-40 select-none overflow-visible"
    >
      <div aria-hidden="true" className="pbr-relief-workspace pointer-events-none absolute inset-0 z-0" />

      <div className="relative z-10 flex flex-col items-center gap-0.5 w-full shrink-0">
        {/* 1. Account */}
        <button
          type="button"
          onClick={onOpenProfileModal}
          data-tip={accountTip}
          data-tip-pos="right"
          aria-label={`الحساب: ${accountTip}`}
          className="relative w-7 h-7 rounded-full bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] flex items-center justify-center text-[12px] font-bold font-alexandria cursor-pointer hover:opacity-90 transition-opacity shrink-0"
        >
          {signedIn ? initial : '؟'}
        </button>
        {signedIn && userCode && (
          <span
            dir="ltr"
            className="text-[7px] font-mono font-bold tracking-tight text-[#5E584F] dark:text-[#A59D90] leading-none pt-0.5 max-w-full truncate"
          >
            {userCode}
          </span>
        )}

        {signedIn && (
          <button
            type="button"
            onClick={onOpenNotifications}
            data-tip={session.unreadCount ? `التنبيهات (${session.unreadCount} جديد)` : 'التنبيهات'}
            data-tip-pos="right"
            aria-label="التنبيهات"
            className={`${BTN} relative mt-0.5`}
          >
            <Bell className="w-3 h-3" />
            {session.unreadCount > 0 && (
              <span className="absolute -top-1 -left-1 min-w-[13px] h-[13px] px-[3px] rounded-full bg-[#B42318] text-white text-[8px] font-bold leading-[13px] text-center">
                {session.unreadCount > 9 ? '9+' : session.unreadCount}
              </span>
            )}
          </button>
        )}

        <Divider />

        {/* 2. App settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          data-tip="الإعدادات العامة والخطوط"
          data-tip-pos="right"
          aria-label="الإعدادات العامة والخطوط"
          className={BTN}
        >
          <SlidersHorizontal className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          data-tip={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
          data-tip-pos="right"
          aria-label={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
          className={`${BTN} dark:text-[#C5A572]`}
        >
          {isDarkMode ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowWorkspacePopover((v) => !v)}
            data-tip="البيانات والتصدير المحلي"
            data-tip-pos="right"
            aria-label="البيانات والتصدير المحلي"
            aria-expanded={showWorkspacePopover}
            className={`w-6 h-6 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
              showWorkspacePopover
                ? 'bg-[#1F4E37] text-[#FAF9F6] border-transparent dark:bg-[#C5A572] dark:text-[#141311]'
                : 'bg-[#FFFFFF] dark:bg-[#24211D] border-[#E5E1D8] dark:border-[#2C2A26] text-[#1F4E37] dark:text-[#C5A572] hover:border-[#C5A572]'
            }`}
          >
            <Database className="w-3 h-3" />
          </button>

          {showWorkspacePopover && (
            <div
              dir="rtl"
              className="absolute top-0 left-[calc(100%+10px)] z-50 rounded-xl bg-[#FAF9F6] dark:bg-[#191816] border border-[#E5E1D8] dark:border-[#2C2A26] shadow-2xl p-2 flex items-center gap-1.5 text-[#1A1917] dark:text-[#F3EFE7]"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenOwnerSync();
                  setShowWorkspacePopover(false);
                }}
                data-tip="ملف لمى والمزامنة المحلية"
                data-tip-pos="top"
                aria-label="ملف لمى والمزامنة المحلية"
                className="w-9 h-9 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1F4E37] dark:text-[#3D7A5A] hover:border-[#C5A572] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Database className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onPrepareForGitHub();
                  setShowWorkspacePopover(false);
                }}
                data-tip="Prepare for GitHub"
                data-tip-pos="top"
                aria-label="Prepare for GitHub"
                className="w-9 h-9 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] hover:border-[#C5A572] flex items-center justify-center cursor-pointer transition-colors"
              >
                <FolderGit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportAsHtml();
                  setShowWorkspacePopover(false);
                }}
                data-tip="Export as HTML"
                data-tip-pos="top"
                aria-label="Export as HTML"
                className="w-9 h-9 rounded-lg bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] hover:border-[#C5A572] flex items-center justify-center cursor-pointer transition-colors"
              >
                <FileCode2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowWorkspacePopover(false)}
                data-tip="إغلاق"
                data-tip-pos="top"
                aria-label="إغلاق"
                className="w-7 h-7 rounded-md hover:bg-[#EFECE5] dark:hover:bg-[#24211D] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {hasLamaData && (
          <button
            type="button"
            onClick={() => onChangePerspective(perspective === 'lama' ? 'new_user' : 'lama')}
            data-tip={
              perspective === 'lama'
                ? 'المنظور: ملف لمى (انقر للتبديل للمستخدم الجديد)'
                : 'المنظور: مستخدم جديد (انقر للعودة لملف لمى)'
            }
            data-tip-pos="right"
            aria-label="تبديل المنظور"
            className={`relative w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
              perspective === 'lama'
                ? 'bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] border-transparent'
                : 'bg-[#FFFFFF] dark:bg-[#24211D] border-[#964112] text-[#964112] dark:text-[#C5824B]'
            }`}
          >
            {perspective === 'lama' ? <Shield className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          </button>
        )}

        <Divider />

        {/* 3. Global navigation */}
        <span className="text-[10px] font-alexandria font-bold tracking-tight text-[#964112] dark:text-[#C5A572] leading-tight text-center py-0.5">
          {activePageName}
        </span>

        <button
          type="button"
          onClick={onOpenManualEntry}
          data-tip="إدخال قراءة يدوية"
          data-tip-pos="right"
          aria-label="تسجيل قراءة يدوية"
          className={BTN}
        >
          <Plus className="w-3 h-3 stroke-[2.2]" />
        </button>

        {isLibraryActive && (
          <div className="flex flex-col items-center gap-0.5 py-0.5 px-0.5 mt-0.5 rounded-md bg-[#EFECE5]/75 dark:bg-[#24211D]/85 border border-[#E5E1D8] dark:border-[#2C2A26]">
            {librarySubItems.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectInputs(sub.id)}
                data-tip={sub.label}
                data-tip-pos="right"
                aria-label={sub.label}
                aria-pressed={inputsSubTab === sub.id}
                className={subBtn(inputsSubTab === sub.id)}
              >
                {sub.icon}
              </button>
            ))}
          </div>
        )}

        {isMarqumActive && (
          <div className="flex flex-col items-center gap-0.5 py-0.5 px-0.5 mt-0.5 rounded-md bg-[#EFECE5]/75 dark:bg-[#24211D]/85 border border-[#E5E1D8] dark:border-[#2C2A26]">
            {marqumSectionItems.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => onChangeStatsSection(sec.id)}
                data-tip={sec.label}
                data-tip-pos="right"
                aria-label={sec.label}
                aria-pressed={statsSection === sec.id}
                className={subBtn(statsSection === sec.id)}
              >
                {sec.icon}
              </button>
            ))}
            <span className="w-3.5 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5" />
            <button
              type="button"
              onClick={() => onJumpToPage(state.page || 1)}
              data-tip={`فتح المصحف (ص ${state.page || 1})`}
              data-tip-pos="right"
              aria-label={`فتح المصحف (ص ${state.page || 1})`}
              className="w-5 h-5 rounded bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] flex items-center justify-center cursor-pointer hover:opacity-90"
            >
              <BookOpen className="w-3 h-3" />
            </button>
          </div>
        )}

        {session.configured && (
          <button
            type="button"
            onClick={onOpenHalls}
            data-tip="القاعات (الأعلام)"
            data-tip-pos="right"
            aria-label="القاعات"
            className={`${BTN} mt-0.5 text-[#964112] dark:text-[#C5A572]`}
          >
            <FlagGlyph className="w-3 h-3" />
          </button>
        )}

        {hasBookmark && (
          <button
            type="button"
            onClick={onJumpToBookmark}
            data-tip={`علامة المصحف (ص ${state.savedBookmark})`}
            data-tip-pos="right"
            aria-label={`علامة المصحف (ص ${state.savedBookmark})`}
            className={`${BTN} mt-0.5 text-[#8B6F47] dark:text-[#C5A572]`}
          >
            <Bookmark className="w-3 h-3 fill-current" />
          </button>
        )}

        <Divider />
      </div>

      {/* 4. Active page tools (filled through <PageRail>) */}
      <div ref={onSlotRef} className="relative z-10 flex-1 min-h-0 w-full flex flex-col items-center" />
    </aside>
  );
};
