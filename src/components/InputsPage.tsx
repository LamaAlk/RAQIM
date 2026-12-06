import React from 'react';
import { AppState, InputsSubTab } from '../types';




const QuranView = React.lazy(() => import('./QuranView').then(m => ({ default: m.QuranView })));
const MisbahaView = React.lazy(() => import('./MisbahaView').then(m => ({ default: m.MisbahaView })));
const DuasView = React.lazy(() => import('./DuasView').then(m => ({ default: m.DuasView })));

interface InputsPageProps {
  state: AppState;
  subTab: InputsSubTab;
  onChangeSubTab: (sub: InputsSubTab) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  isImmersive: boolean;
  onToggleImmersive: () => void;
  onAddRibbonItem: (text: string, group: string) => void;
  onJumpToPage: (pageNum: number, verseKey?: string) => void;
  highlightedVerseKey?: string | null;
  onClearHighlightedVerse?: () => void;
  onOpenDhikrInMisbaha: (title: string, goal: number) => void;
}

export const InputsPage: React.FC<InputsPageProps> = ({
  state,
  subTab,
  onUpdateState,
  isImmersive,
  onToggleImmersive,
  onAddRibbonItem,
  onJumpToPage,
  highlightedVerseKey,
  onClearHighlightedVerse,
  onOpenDhikrInMisbaha,
}) => {
  return (
    <div className="flex flex-col h-full w-full bg-[#F6F4EF] dark:bg-[#141311] overflow-hidden">
      <div className="flex-1 min-h-0 overflow-hidden">
        <React.Suspense fallback={<div role="status" className="m-auto p-4 text-center text-sm">جارٍ تحميل القسم…</div>}>
        {subTab === 'quran' ? (
          <QuranView
            state={state}
            onUpdateState={onUpdateState}
            isImmersive={isImmersive}
            onToggleImmersive={onToggleImmersive}
            onAddRibbonItem={onAddRibbonItem}
            highlightedVerseKey={highlightedVerseKey}
            onClearHighlightedVerse={onClearHighlightedVerse}
          />
        ) : subTab === 'misbaha' ? (
          <MisbahaView state={state} onUpdateState={onUpdateState} />
        ) : (
          <DuasView
            state={state}
            onUpdateState={onUpdateState}
            onJumpToPage={onJumpToPage}
            onOpenDhikrInMisbaha={onOpenDhikrInMisbaha}
          />
        )}
        </React.Suspense>
      </div>
    </div>
  );
};
