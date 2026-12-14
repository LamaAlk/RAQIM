import React from 'react';
import { AppState, CommunitySticker, GanttMode, OutputsSubTab } from '../types';
import { RemoteFriendRecord, RemoteProfileDoc } from '../firebase';
import { CalendarSticker } from '../utils/stickerStorage';
import { CalendarView } from './CalendarView';

interface OutputsPageProps {
  state: AppState;
  onChangeSubTab: (sub: OutputsSubTab) => void;
  sahifaMode?: GanttMode;
  onChangeSahifaMode?: (mode: GanttMode) => void;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  onJumpToPage: (pageNum: number) => void;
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
  onChangeSubTab,
  sahifaMode,
  onChangeSahifaMode,
  onUpdateState,
  onJumpToPage,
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
          <CalendarView
            state={state}
            onUpdateState={onUpdateState}
            onJumpToPage={onJumpToPage}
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
            ganttMode={sahifaMode}
            onChangeGanttMode={onChangeSahifaMode}
          />
      </div>
    </div>
  );
};
