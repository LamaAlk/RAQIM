import {
  PrivacyLevel,
} from './types';

export interface LocalUserIdentity {
  uid: string;
  displayName?: string | null;
  email?: string | null;
}

export interface SharedGoalSummary {
  id: string;
  name: string;
  progressPct: number;
  startDate?: string;
  endDate?: string;
}

export interface RemoteProfileDoc {
  uid: string;
  raqimId: string;
  displayName: string;
  nowStatus: string;
  plansPrivacy: PrivacyLevel;
  stickersViewPrivacy: PrivacyLevel;
  stickersPlacePrivacy: PrivacyLevel;
  hasPassword?: boolean;
  sharedGoals: SharedGoalSummary[];
  updatedAt?: number;
}

export interface RemoteFriendRecord {
  friendUid: string;
  raqimId: string;
  displayName: string;
  addedAt: number;
}
