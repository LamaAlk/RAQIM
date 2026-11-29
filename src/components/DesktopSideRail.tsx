import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  CalendarDays,
  CalendarRange,
  Database,
  Eye,
  FileCode2,
  FolderGit2,
  Layers,
  ListChecks,
  Moon,
  Plus,
  Shield,
  SlidersHorizontal,
  Sun,
  Target,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ActiveTab, AppState, GanttMode, InputsSubTab, OutputsSubTab } from '../types';
import type { ViewPerspective } from './Header';
import type { StatsViewSection } from './StatsView';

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

interface DesktopSideRailProps {
  state: AppState;
  activeTab: ActiveTab;
  inputsSubTab: InputsSubTab;
  outputsSubTab: OutputsSubTab;
  sahifaMode: GanttMode;
  onChangeSahifaMode: (mode: GanttMode) => void;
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
  onNavigateInputs: () => void;
  onToggleTheme: () => void;
  onSelectInputs: (sub: InputsSubTab) => void;
  onSelectOutputs: (sub: OutputsSubTab) => void;
  onOpenManualEntry: () => void;
  onOpenProfileModal: () => void;
  onOpenSettings: () => void;
  isImmersive: boolean;
}

export const DesktopSideRail: React.FC<DesktopSideRailProps> = ({
  state,
  activeTab,
  inputsSubTab,
  outputsSubTab,
  sahifaMode,
  onChangeSahifaMode,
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
  onNavigateInputs,
  onToggleTheme,
  onSelectInputs,
  onOpenManualEntry,
  onOpenProfileModal,
  onOpenSettings,
  isImmersive,
}) => {
  const [showWorkspacePopover, setShowWorkspacePopover] = useState<boolean>(false);

  if (isImmersive) return null;

  const isDarkMode = state.theme === 'dark';
  const hasBookmark = !!state.savedBookmark;
  const showPerspectiveSwitcher = hasLamaData;

  const isLibraryActive = activeTab === 'inputs';
  const isSahifaActive =
    activeTab === 'outputs' && (outputsSubTab === 'calendar' || outputsSubTab === 'goals');
  const isMarqumActive = activeTab === 'outputs' && outputsSubTab === 'stats';

  const activePageName = isLibraryActive ? 'مكتبة' : isMarqumActive ? 'مرقوم' : 'صحيفة';

  const librarySubItems: Array<{
    id: InputsSubTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'duas', label: 'المحفوظات', icon: <BookmarkLibraryIcon className="w-3 h-3" /> },
    { id: 'quran', label: 'القرآن', icon: <OpenMushafIcon className="w-3 h-3" /> },
    { id: 'misbaha', label: 'المسبحة', icon: <MisbahaBeadsNavIcon className="w-3 h-3" /> },
  ];

  const sahifaTextScaleItems: Array<{ id: GanttMode; label: string }> = [
    { id: 'yearly', label: 'سنة' },
    { id: 'monthly', label: 'شهر' },
    { id: 'daily', label: 'يوم' },
  ];

  const sahifaExtraScaleItems: Array<{ id: GanttMode; tip: string; icon: React.ReactNode }> = [
    { id: 'weekly', tip: 'الأسبوع', icon: <CalendarRange className="w-3 h-3" /> },
    { id: 'plan', tip: 'عرض الخطة', icon: <Layers className="w-3 h-3" /> },
    { id: 'plans_tool', tip: 'أداة إدارة الخطط', icon: <ListChecks className="w-3 h-3" /> },
  ];

  const marqumSectionItems: Array<{
    id: StatsViewSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'charts', label: 'الرسوم البيانية', icon: <BarChart3 className="w-3 h-3" /> },
    { id: 'plans', label: 'تحليل الخطط', icon: <Target className="w-3 h-3" /> },
    { id: 'period', label: 'تقرير الفترة', icon: <CalendarDays className="w-3 h-3" /> },
  ];

  return (
    <aside
      aria-label="شريط الأدوات والإعدادات"
      style={{ boxShadow: 'var(--pbr-shadow-rail, none)' }}
      className="relative flex flex-col items-center justify-between w-[40px] min-w-[40px] max-w-[40px] shrink-0 py-[20px] px-0.5 bg-[#FAF9F6] dark:bg-[#191816] border-l border-[#E5E1D8] dark:border-[#2C2A26] z-40 select-none overflow-visible"
    >
      {/* 2048x2048 Tactile Matte Surface Relief on Right Side Panel */}
      <div
        aria-hidden="true"
        className="pbr-relief-workspace pointer-events-none absolute inset-0 z-0"
      />

      {/* Top: Brand + Active Page Name + Quick Add + Contextual Sub-Controls */}
      <div className="relative z-10 flex flex-col items-center gap-0.5 w-full">
        <button
          type="button"
          onClick={onNavigateInputs}
          data-tip="رقيم — المصحف"
          data-tip-pos="left"
          aria-label="رقيم — المصحف"
          className="w-6 h-6 rounded-md bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] flex items-center justify-center text-[10px] font-bold font-alexandria cursor-pointer hover:opacity-90 transition-opacity shrink-0"
        >
          ر
        </button>

        <span className="text-[10px] font-alexandria font-bold tracking-tight text-[#964112] dark:text-[#C5A572] leading-tight text-center py-0.5">
          {activePageName}
        </span>

        <button
          type="button"
          onClick={onOpenManualEntry}
          data-tip="إدخال قراءة يدوية"
          data-tip-pos="left"
          aria-label="تسجيل قراءة يدوية"
          className="w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] hover:border-[#C5A572] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3 h-3 stroke-[2.2]" />
        </button>

        <span className="w-4 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5 shrink-0" />

        {/* Contextual Controls when in المكتبة */}
        {isLibraryActive && (
          <div className="flex flex-col items-center gap-0.5 py-0.5 px-0.5 rounded-md bg-[#EFECE5]/75 dark:bg-[#24211D]/85 border border-[#E5E1D8] dark:border-[#2C2A26]">
            {librarySubItems.map((sub) => {
              const isSubAct = inputsSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectInputs(sub.id)}
                  data-tip={sub.label}
                  data-tip-pos="left"
                  aria-label={sub.label}
                  className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                    isSubAct
                      ? 'bg-[#964112] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311]'
                      : 'text-[#5E584F] dark:text-[#A59D90] hover:bg-[#FFFFFF] dark:hover:bg-[#191816] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
                  }`}
                >
                  {sub.icon}
                </button>
              );
            })}
          </div>
        )}

        {/* Contextual Controls when in صحيفة: سنة / شهر / يوم as bare text buttons without a group wrapper */}
        {isSahifaActive && (
          <>
            {sahifaTextScaleItems.map((sc) => {
              const isScaleAct = sahifaMode === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onChangeSahifaMode(sc.id)}
                  aria-label={sc.label}
                  aria-pressed={isScaleAct}
                  className={`w-full py-0.5 px-0.5 text-[10px] font-alexandria leading-tight text-center bg-transparent border-0 transition-colors cursor-pointer ${
                    isScaleAct
                      ? 'font-bold text-[#964112] dark:text-[#C5A572] underline underline-offset-4 decoration-[1.5px]'
                      : 'font-medium text-[#5E584F] dark:text-[#A59D90] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}

            <span className="w-4 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5 shrink-0" />

            {sahifaExtraScaleItems.map((sc) => {
              const isScaleAct = sahifaMode === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onChangeSahifaMode(sc.id)}
                  data-tip={sc.tip}
                  data-tip-pos="left"
                  aria-label={sc.tip}
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                    isScaleAct
                      ? 'bg-[#964112] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311]'
                      : 'text-[#5E584F] dark:text-[#A59D90] hover:bg-[#EFECE5] dark:hover:bg-[#24211D] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
                  }`}
                >
                  {sc.icon}
                </button>
              );
            })}
          </>
        )}

        {/* Contextual Controls when in مرقوم */}
        {isMarqumActive && (
          <div className="flex flex-col items-center gap-0.5 py-0.5 px-0.5 rounded-md bg-[#EFECE5]/75 dark:bg-[#24211D]/85 border border-[#E5E1D8] dark:border-[#2C2A26]">
            {marqumSectionItems.map((sec) => {
              const isAct = statsSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onChangeStatsSection(sec.id)}
                  data-tip={sec.label}
                  data-tip-pos="left"
                  aria-label={sec.label}
                  className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-[#964112] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311]'
                      : 'text-[#5E584F] dark:text-[#A59D90] hover:bg-[#FFFFFF] dark:hover:bg-[#191816] hover:text-[#1A1917] dark:hover:text-[#F3EFE7]'
                  }`}
                >
                  {sec.icon}
                </button>
              );
            })}
            <span className="w-3.5 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5" />
            <button
              type="button"
              onClick={() => onJumpToPage(state.page || 1)}
              data-tip={`فتح المصحف (ص ${state.page || 1})`}
              data-tip-pos="left"
              aria-label={`فتح المصحف (ص ${state.page || 1})`}
              className="w-5 h-5 rounded bg-[#1A1917] dark:bg-[#C5A572] text-[#FAF9F6] dark:text-[#141311] flex items-center justify-center cursor-pointer hover:opacity-90"
            >
              <BookOpen className="w-3 h-3" />
            </button>
          </div>
        )}

        {hasBookmark && (
          <>
            <span className="w-4 h-px bg-[#E5E1D8] dark:bg-[#2C2A26] my-0.5 shrink-0" />
            <button
              type="button"
              onClick={onJumpToBookmark}
              data-tip={`علامة المصحف (ص ${state.savedBookmark})`}
              data-tip-pos="left"
              aria-label={`علامة المصحف (ص ${state.savedBookmark})`}
              className="w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#8B6F47] dark:text-[#C5A572] hover:border-[#C5A572] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Bookmark className="w-3 h-3 fill-current" />
            </button>
          </>
        )}
      </div>

      {/* Bottom: Global App Settings (All inside the 30px Right Rail) */}
      <div className="relative z-10 flex flex-col items-center gap-1 mt-1 pt-1 border-t border-[#E5E1D8] dark:border-[#2C2A26] w-full shrink-0">
        {showPerspectiveSwitcher && (
          <button
            type="button"
            onClick={() => onChangePerspective(perspective === 'lama' ? 'new_user' : 'lama')}
            data-tip={
              perspective === 'lama'
                ? 'المنظور: ملف لمى (انقر للتبديل للمستخدم الجديد)'
                : 'المنظور: مستخدم جديد (انقر للعودة لملف لمى)'
            }
            data-tip-pos="left"
            aria-label="تبديل المنظور"
            className={`relative w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
              perspective === 'lama'
                ? 'bg-[#1A1917] text-[#FAF9F6] dark:bg-[#C5A572] dark:text-[#141311] border-transparent'
                : 'bg-[#FFFFFF] dark:bg-[#24211D] border-[#964112] text-[#964112] dark:text-[#C5824B]'
            }`}
          >
            {perspective === 'lama' ? (
              <Shield className="w-3 h-3" />
            ) : (
              <Eye className="w-3 h-3" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          data-tip={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
          data-tip-pos="left"
          aria-label={isDarkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
          className="w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#C5A572] hover:border-[#C5A572] flex items-center justify-center transition-colors cursor-pointer"
        >
          {isDarkMode ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={onOpenProfileModal}
          data-tip={state.userName || 'البروفايل'}
          data-tip-pos="left"
          aria-label="البروفايل"
          className="w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] hover:border-[#C5A572] flex items-center justify-center transition-colors cursor-pointer"
        >
          <UserIcon className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          data-tip="الإعدادات العامة والخطوط"
          data-tip-pos="left"
          aria-label="الإعدادات العامة والخطوط"
          className="w-6 h-6 rounded-md bg-[#FFFFFF] dark:bg-[#24211D] border border-[#E5E1D8] dark:border-[#2C2A26] text-[#1A1917] dark:text-[#F3EFE7] hover:border-[#C5A572] flex items-center justify-center cursor-pointer transition-colors"
        >
          <SlidersHorizontal className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={() => setShowWorkspacePopover((v) => !v)}
          data-tip="البيانات والتصدير المحلي"
          data-tip-pos="left"
          aria-label="البيانات والتصدير المحلي"
          className={`w-6 h-6 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
            showWorkspacePopover
              ? 'bg-[#1F4E37] text-[#FAF9F6] border-transparent dark:bg-[#C5A572] dark:text-[#141311]'
              : 'bg-[#FFFFFF] dark:bg-[#24211D] border-[#E5E1D8] dark:border-[#2C2A26] text-[#1F4E37] dark:text-[#C5A572] hover:border-[#C5A572]'
          }`}
        >
          <Database className="w-3 h-3" />
        </button>
      </div>

      {/* Workspace Tools Floating Popover anchored to the 30px Rail */}
      {showWorkspacePopover && (
        <div
          dir="rtl"
          className="fixed bottom-3 right-[46px] z-50 rounded-xl bg-[#FAF9F6] dark:bg-[#191816] border border-[#E5E1D8] dark:border-[#2C2A26] shadow-2xl p-2 flex items-center gap-1.5 text-[#1A1917] dark:text-[#F3EFE7]"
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
    </aside>
  );
};
