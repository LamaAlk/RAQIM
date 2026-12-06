import React from 'react';
import { AppState, CommunitySticker, GanttMode, OutputsSubTab } from '../types';
import { RemoteFriendRecord, RemoteProfileDoc } from '../firebase';
import { CalendarSticker } from '../utils/stickerStorage';
import type { StatsViewSection } from './StatsView';
import { CalendarView } from './CalendarView';


const StatsView = React.lazy(() => import('./StatsView').then(m => ({ default: m.StatsView })));
const FamilySharingView = React.lazy(() => import('./FamilySharingView').then(m => ({ default: m.FamilySharingView })));

interface OutputsPageProps {
  state: AppState;
  subTab: OutputsSubTab;
  onChangeSubTab: (sub: OutputsSubTab) => void;
  statsSection?: StatsViewSection;
  onChangeStatsSection?: (section: StatsViewSection) => void;
  sahifaMode?: GanttMode;
  onChangeSahifaMode?: (mode: GanttMode) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onJumpToPage: (pageNum: number) => void;
  onOpenArchiveModal: () => void;
  onOpenManualEntry?: (dateStr?: string) => void;
  onOpenProfileModal?: () => void;
  remoteFriends?: RemoteFriendRecord[];
  communityProfiles?: RemoteProfileDoc[];
  libraryStickers?: CommunitySticker[];
  onAddLocalLibraryStickers?: (items: CommunitySticker[]) => void;
  communityCalendarStickers?: CalendarSticker[];
  onRefreshCommunityStickers?: () => void;
  isNewUserPreview?: boolean;
}

export const OutputsPage: React.FC<OutputsPageProps> = ({
  state,
  subTab,
  onChangeSubTab,
  statsSection,
  onChangeStatsSection,
  sahifaMode,
  onChangeSahifaMode,
  onUpdateState,
  onJumpToPage,
  onOpenArchiveModal,
  onOpenManualEntry,
  onOpenProfileModal,
  remoteFriends = [],
  communityProfiles = [],
  libraryStickers = [],
  onAddLocalLibraryStickers,
  communityCalendarStickers = [],
  onRefreshCommunityStickers,
  isNewUserPreview = false,
}) => {
  return (
    <div className="flex flex-col h-full w-full bg-[#F6F4EF] dark:bg-[#141311] overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <React.Suspense fallback={<div role="status" className="m-auto p-4 text-center text-sm">جارٍ تحميل القسم…</div>}>
        {subTab === 'stats' ? (
          <StatsView
            state={state}
            activeSection={statsSection}
            onChangeSection={onChangeStatsSection}
            onUpdateState={onUpdateState}
            onJumpToPage={onJumpToPage}
            onNavigateOutputsTab={onChangeSubTab}
          />
        ) : subTab === 'community' ? (
          <FamilySharingView
            state={state}
            onUpdateState={onUpdateState}
            onJumpToPage={onJumpToPage}
          />
        ) : (
          <CalendarView
            state={state}
            onUpdateState={onUpdateState}
            onJumpToPage={onJumpToPage}
            onOpenArchiveModal={onOpenArchiveModal}
            onNavigateOutputsTab={onChangeSubTab}
            onOpenManualEntry={onOpenManualEntry}
            onOpenProfileModal={onOpenProfileModal}
            remoteFriends={remoteFriends}
            communityProfiles={communityProfiles}
            libraryStickers={libraryStickers}
            onAddLocalLibraryStickers={onAddLocalLibraryStickers}
            communityCalendarStickers={communityCalendarStickers}
            onRefreshCommunityStickers={onRefreshCommunityStickers}
            isNewUserPreview={isNewUserPreview}
            initialGanttMode={subTab === 'goals' ? 'plans_tool' : undefined}
            ganttMode={sahifaMode}
            onChangeGanttMode={onChangeSahifaMode}
          />
        )}
        </React.Suspense>
      </div>
    </div>
  );
};
