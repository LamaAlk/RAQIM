import React from 'react';
import { ActiveTab, OutputsSubTab } from '../types';

interface RaqimNavPillProps {
  activeTab: ActiveTab;
  outputsSubTab: OutputsSubTab;
  onSelectMarqum: () => void;
  onSelectSahifa: () => void;
  onSelectLibrary: () => void;
  isImmersive: boolean;
}

export const RaqimNavPill: React.FC<RaqimNavPillProps> = ({
  activeTab,
  outputsSubTab,
  onSelectMarqum,
  onSelectSahifa,
  onSelectLibrary,
  isImmersive,
}) => {
  if (isImmersive) return null;

  const isMarqum = activeTab === 'outputs' && outputsSubTab === 'stats';
  const isLibrary = activeTab === 'inputs';
  const isSahifa = !isMarqum && !isLibrary;

  return (
    <div
      dir="rtl"
      className="fixed top-1 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex justify-center max-w-[calc(100vw-68px)]"
    >
      <nav
        className="nav-pill pointer-events-auto"
        aria-label="التنقل الرئيسي"
      >
        <div className="nav-icons">
          {/* 1. مرقوم */}
          <button
            type="button"
            onClick={onSelectMarqum}
            className={`nav-btn ${isMarqum ? 'active' : ''}`}
            data-title="مرقوم"
            aria-label="مرقوم"
            aria-current={isMarqum ? 'page' : undefined}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="3" y="13" width="4.5" height="8" rx="1.2" />
              <rect x="9.75" y="8.5" width="4.5" height="12.5" rx="1.2" />
              <rect x="16.5" y="4" width="4.5" height="17" rx="1.2" />
            </svg>
          </button>

          {/* 2. صحيفة */}
          <button
            type="button"
            onClick={onSelectSahifa}
            className={`nav-btn ${isSahifa ? 'active' : ''}`}
            data-title="صحيفة"
            aria-label="صحيفة"
            aria-current={isSahifa ? 'page' : undefined}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="3" y="7" width="4.5" height="10.5" rx="1.2" />
              <rect x="9.75" y="10.5" width="4.5" height="10.5" rx="1.2" />
              <rect x="16.5" y="3.5" width="4.5" height="10.5" rx="1.2" />
            </svg>
          </button>

          {/* 3. المكتبة */}
          <button
            type="button"
            onClick={onSelectLibrary}
            className={`nav-btn ${isLibrary ? 'active' : ''}`}
            data-title="المكتبة"
            aria-label="المكتبة"
            aria-current={isLibrary ? 'page' : undefined}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect
                x="4.8"
                y="4"
                width="4"
                height="17"
                rx="1.1"
                transform="rotate(14 6.8 12.5)"
              />
              <rect x="11.5" y="4" width="4" height="17" rx="1.1" />
              <rect x="16.8" y="4" width="4" height="17" rx="1.1" />
            </svg>
          </button>
        </div>

        <div className="nav-labels">
          <span className="brand-title">رقيم</span>
        </div>
      </nav>
    </div>
  );
};
