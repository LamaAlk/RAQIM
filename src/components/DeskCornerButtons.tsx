/** Two small round buttons at the end of the top bar: full screen, and undo. */
import React, { useEffect, useState } from 'react';
import { BookOpenText, Maximize2, Minimize2, Undo2 } from 'lucide-react';
import { openGuide } from './AppGuide';
import { canFullscreen, isFullscreen, toggleFullscreen } from '../utils/fullscreen';
import { UNDO_STATE_EVENT, UndoStateDetail, requestUndo } from '../utils/undo';

const btn =
  'w-8 h-8 rounded-full bg-[#141311] text-[#F3EFE6] flex items-center justify-center shadow-[0_8px_18px_-8px_rgba(0,0,0,0.5)] cursor-pointer hover:scale-105 transition-transform disabled:opacity-35 disabled:cursor-default disabled:hover:scale-100';

const barBtn =
  'w-[30px] h-[30px] rounded-full bg-[#F5F2ED] dark:bg-[#1C1A17] text-[#3A3A3A] dark:text-[#EAE4DA] border border-[#D1D1D1]/45 dark:border-[#C5A572]/20 shadow-[0_4px_16px_rgba(0,0,0,0.06),0_1px_3px_rgba(0,0,0,0.05)] flex items-center justify-center cursor-pointer hover:opacity-75 transition-opacity disabled:opacity-35 disabled:cursor-default';

export const DeskCornerButtons: React.FC<{ variant?: 'desk' | 'bar' }> = ({ variant = 'desk' }) => {
  const cls = variant === 'bar' ? barBtn : btn;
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
      {variant === 'bar' && (
        <button type="button" onClick={openGuide} aria-label="دليل رقيم" title="دليل رقيم" className={cls}>
          <BookOpenText className="w-3.5 h-3.5" />
        </button>
      )}
      {canFullscreen() && (
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label={full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}
          title={full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'}
          className={cls}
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
        className={cls}
      >
        <Undo2 className="w-3.5 h-3.5" />
      </button>
    </>
  );
};
