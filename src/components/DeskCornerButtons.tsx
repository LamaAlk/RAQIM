/** Two small round buttons beside the sahifa's dials: full screen, and undo. */
import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Undo2 } from 'lucide-react';
import { canFullscreen, isFullscreen, toggleFullscreen } from '../utils/fullscreen';
import { UNDO_STATE_EVENT, UndoStateDetail, requestUndo } from '../utils/undo';

const btn =
  'w-8 h-8 rounded-full bg-[#141311] text-[#F3EFE6] flex items-center justify-center shadow-[0_8px_18px_-8px_rgba(0,0,0,0.5)] cursor-pointer hover:scale-105 transition-transform disabled:opacity-35 disabled:cursor-default disabled:hover:scale-100';

export const DeskCornerButtons: React.FC = () => {
  const [full, setFull] = useState(() => (typeof document !== 'undefined' ? isFullscreen() : false));
  const [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    const onFs = () => setFull(isFullscreen());
    const onUndo = (e: Event) => setCanUndo(Boolean((e as CustomEvent<UndoStateDetail>).detail?.canUndo));
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    window.addEventListener(UNDO_STATE_EVENT, onUndo);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      window.removeEventListener(UNDO_STATE_EVENT, onUndo);
    };
  }, []);
  return (
    <>
      {canFullscreen() && (
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}
          title={full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}
          className={btn}
        >
          {full ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      )}
      <button
        type="button"
        onClick={requestUndo}
        disabled={!canUndo}
        aria-label="تراجع"
        title="تراجع (Ctrl+Z)"
        className={btn}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
    </>
  );
};
