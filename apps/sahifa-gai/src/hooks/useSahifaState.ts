import { useCallback, useEffect, useState } from 'react';
import type {
  BookPageEntry,
  DailyTimeBlock,
  DayQuickNote,
  PlacedSticker,
  SahifaBook,
  SahifaPreferences,
  SahifaState,
  WallBoardCard,
} from '../types/sahifa';
import {
  MAX_DESK_BOOKS,
  addDaysIso,
  buildDefaultDailyBlocks,
  createInitialSahifaState,
  getTodayIso,
} from '../data/sahifaData';

const STORAGE_KEY = 'raqim_sahifa_state_v2';

function loadState(): SahifaState {
  const fallback = createInitialSahifaState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SahifaState>;
    const loadedBooks =
      Array.isArray(parsed.books) && parsed.books.length > 0 ? parsed.books : fallback.books;
    const existingIds = new Set(loadedBooks.map((b) => b.id));
    const missingFurBooks = fallback.books.filter(
      (b) =>
        (b.id === 'book_cowhide' || b.id === 'book_zebra' || b.id === 'book_dalmatian') &&
        !existingIds.has(b.id)
    );
    const mergedBooks = missingFurBooks.length > 0 ? [...loadedBooks, ...missingFurBooks] : loadedBooks;
    const validIds = new Set(mergedBooks.map((b) => b.id));

    let deskBookIds: string[];
    if (Array.isArray(parsed.deskBookIds)) {
      deskBookIds = Array.from(
        new Set(parsed.deskBookIds.filter((id) => typeof id === 'string' && validIds.has(id)))
      ).slice(0, MAX_DESK_BOOKS);
    } else {
      deskBookIds = fallback.deskBookIds
        .filter((id) => validIds.has(id))
        .slice(0, MAX_DESK_BOOKS);
      if (deskBookIds.length === 0) {
        deskBookIds = mergedBooks.slice(0, MAX_DESK_BOOKS).map((b) => b.id);
      }
    }

    return {
      ...fallback,
      ...parsed,
      books: mergedBooks,
      deskBookIds,
      stickers: Array.isArray(parsed.stickers) ? parsed.stickers : fallback.stickers,
      customStickerLibrary: Array.isArray(parsed.customStickerLibrary) ? parsed.customStickerLibrary : [],
      dayNotes: parsed.dayNotes && typeof parsed.dayNotes === 'object' ? parsed.dayNotes : fallback.dayNotes,
      dailyBlocks: parsed.dailyBlocks && typeof parsed.dailyBlocks === 'object' ? parsed.dailyBlocks : {},
      wallCards: Array.isArray(parsed.wallCards) ? parsed.wallCards : fallback.wallCards,
      wallThreads: Array.isArray(parsed.wallThreads) ? parsed.wallThreads : fallback.wallThreads,
      preferences: { ...fallback.preferences, ...(parsed.preferences || {}) },
    };
  } catch {
    return fallback;
  }
}

export function useSahifaState() {
  const [state, setState] = useState<SahifaState>(loadState);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const isDark = state.preferences.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#131210' : '#F3EFE8');
    }
  }, [state.preferences.theme]);

  const updatePreferences = useCallback((patch: Partial<SahifaPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  // Book CRUD & desk slot management (strictly max 3 leather books on desk for smooth FPS)
  const createBook = useCallback(
    (bookInput: Omit<SahifaBook, 'id' | 'pages'>): SahifaBook => {
      const created: SahifaBook = {
        ...bookInput,
        id: `book_${Date.now()}`,
        pages: {},
      };
      let placedOnDesk = false;
      setState((prev) => {
        const canPlace = prev.deskBookIds.length < MAX_DESK_BOOKS;
        placedOnDesk = canPlace;
        return {
          ...prev,
          books: [created, ...prev.books],
          deskBookIds: canPlace ? [...prev.deskBookIds, created.id] : prev.deskBookIds,
        };
      });
      showToast(
        placedOnDesk
          ? `أُنشئ «${created.name}» ووُضع على الطاولة`
          : `أُنشئ «${created.name}» وحُفظ في نافذة «إضافة» (الطاولة ممتلئة ٣/٣)`
      );
      return created;
    },
    [showToast]
  );

  const placeBookOnDesk = useCallback(
    (bookId: string): boolean => {
      if (state.deskBookIds.includes(bookId)) return true;
      if (state.deskBookIds.length >= MAX_DESK_BOOKS) {
        showToast('الحد الأقصى ٣ كتب على الطاولة — اسحب كتاباً إلى «إضافة» لإرجاعه أولاً');
        return false;
      }
      const book = state.books.find((b) => b.id === bookId);
      setState((prev) => {
        if (prev.deskBookIds.includes(bookId) || prev.deskBookIds.length >= MAX_DESK_BOOKS) {
          return prev;
        }
        return {
          ...prev,
          deskBookIds: [...prev.deskBookIds, bookId],
        };
      });
      if (book) {
        showToast(`وُضع «${book.name}» على الطاولة`);
      }
      return true;
    },
    [showToast, state.books, state.deskBookIds]
  );

  const returnBookToLibrary = useCallback(
    (bookId: string) => {
      const book = state.books.find((b) => b.id === bookId);
      setState((prev) => {
        if (!prev.deskBookIds.includes(bookId)) return prev;
        return {
          ...prev,
          deskBookIds: prev.deskBookIds.filter((id) => id !== bookId),
        };
      });
      if (book) {
        showToast(`أُعيد «${book.name}» إلى نافذة إضافة`);
      }
    },
    [showToast, state.books]
  );

  const updateBook = useCallback((bookId: string, patch: Partial<SahifaBook>) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === bookId ? { ...b, ...patch } : b)),
    }));
  }, []);

  const moveBookStartDate = useCallback(
    (bookId: string, newStartDate: string) => {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) => (b.id === bookId ? { ...b, startDate: newStartDate } : b)),
      }));
      showToast(`نُقلت بداية الخطة إلى ${newStartDate}`);
    },
    [showToast]
  );

  const deleteBook = useCallback(
    (bookId: string) => {
      setState((prev) => ({
        ...prev,
        books: prev.books.filter((b) => b.id !== bookId),
        deskBookIds: prev.deskBookIds.filter((id) => id !== bookId),
      }));
      showToast('تم حذف الدفتر من الصحيفة');
    },
    [showToast]
  );

  const updateBookPage = useCallback(
    (bookId: string, dayIndex: number, updater: (entry: BookPageEntry) => BookPageEntry) => {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((book) => {
          if (book.id !== bookId) return book;
          const existing: BookPageEntry = book.pages[dayIndex] || {
            dayIndex,
            dateIso: addDaysIso(book.startDate, dayIndex - 1),
            note: '',
            completedTaskIds: [],
          };
          const nextEntry = updater(existing);
          return {
            ...book,
            pages: { ...book.pages, [dayIndex]: nextEntry },
          };
        }),
      }));
    },
    []
  );

  // Stickers CRUD
  const placeSticker = useCallback(
    (stickerKey: string, label: string, monthKey: string, customImageUrl?: string) => {
      const placed: PlacedSticker = {
        id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        stickerKey,
        label,
        customImageUrl,
        monthKey,
        xPct: 12 + Math.round(Math.random() * 55),
        yPct: 14 + Math.round(Math.random() * 45),
        sizePx: 68,
        rotationDeg: Math.round((Math.random() - 0.5) * 14),
        locked: false,
      };
      setState((prev) => ({
        ...prev,
        stickers: [...prev.stickers, placed],
      }));
      showToast(`وُضع ستيكر «${label}» على الصحيفة`);
      return placed.id;
    },
    [showToast]
  );

  const updateSticker = useCallback((stickerId: string, patch: Partial<PlacedSticker>) => {
    setState((prev) => ({
      ...prev,
      stickers: prev.stickers.map((s) => (s.id === stickerId ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteSticker = useCallback((stickerId: string) => {
    setState((prev) => ({
      ...prev,
      stickers: prev.stickers.filter((s) => s.id !== stickerId),
    }));
  }, []);

  const addCustomStickerToLibrary = useCallback(
    (label: string, imageUrl: string) => {
      const item = { id: `cstk_${Date.now()}`, label: label.trim() || 'ستيكر خاص', imageUrl };
      setState((prev) => ({
        ...prev,
        customStickerLibrary: [item, ...prev.customStickerLibrary],
      }));
      showToast('أُضيف الستيكر إلى مكتبتك');
      return item;
    },
    [showToast]
  );

  // Day quick notes & daily blocks
  const updateDayNote = useCallback((dateIso: string, patch: Partial<DayQuickNote>) => {
    setState((prev) => {
      const current: DayQuickNote = prev.dayNotes[dateIso] || {
        dateIso,
        text: '',
        completedBlocks: [],
        tahsinMorning: false,
        tahsinEvening: false,
      };
      return {
        ...prev,
        dayNotes: {
          ...prev.dayNotes,
          [dateIso]: { ...current, ...patch },
        },
      };
    });
  }, []);

  const toggleDailyBlockComplete = useCallback((dateIso: string, blockId: string) => {
    setState((prev) => {
      const current: DayQuickNote = prev.dayNotes[dateIso] || {
        dateIso,
        text: '',
        completedBlocks: [],
      };
      const done = current.completedBlocks.includes(blockId);
      return {
        ...prev,
        dayNotes: {
          ...prev.dayNotes,
          [dateIso]: {
            ...current,
            completedBlocks: done
              ? current.completedBlocks.filter((id) => id !== blockId)
              : [...current.completedBlocks, blockId],
          },
        },
      };
    });
  }, []);

  const addDailyTimeBlock = useCallback(
    (dateIso: string, block: Omit<DailyTimeBlock, 'id'>) => {
      setState((prev) => {
        const existing =
          prev.dailyBlocks[dateIso] || buildDefaultDailyBlocks(prev.preferences.city);
        const created: DailyTimeBlock = { ...block, id: `blk_${Date.now()}` };
        return {
          ...prev,
          dailyBlocks: {
            ...prev.dailyBlocks,
            [dateIso]: [...existing, created].sort((a, b) => a.startHour - b.startHour),
          },
        };
      });
      showToast('أُضيفت الفترة إلى جدول اليوم');
    },
    [showToast]
  );

  const deleteDailyTimeBlock = useCallback((dateIso: string, blockId: string) => {
    setState((prev) => {
      const existing =
        prev.dailyBlocks[dateIso] || buildDefaultDailyBlocks(prev.preferences.city);
      return {
        ...prev,
        dailyBlocks: {
          ...prev.dailyBlocks,
          [dateIso]: existing.filter((b) => b.id !== blockId),
        },
      };
    });
  }, []);

  // Backup export/import
  const exportSahifaBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sahifa-raqim-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير نسخة الصحيفة بنجاح');
  }, [state, showToast]);

  const importSahifaBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<SahifaState>;
        if (!parsed || typeof parsed !== 'object') throw new Error();
        const base = createInitialSahifaState();
        setState({
          ...base,
          ...parsed,
          preferences: { ...base.preferences, ...(parsed.preferences || {}) },
        });
        showToast('تم استيراد بيانات الصحيفة بنجاح');
      } catch {
        showToast('تعذر قراءة الملف المحدد');
      }
    },
    [showToast]
  );

  // Wall Board Cards & Threads CRUD
  const addWallCard = useCallback(
    (card: Omit<WallBoardCard, 'id'>) => {
      const created: WallBoardCard = { ...card, id: `card_${Date.now()}` };
      setState((prev) => ({
        ...prev,
        wallCards: [...prev.wallCards, created],
      }));
      showToast('ثُبّتت البطاقة على اللوح الجداري');
      return created;
    },
    [showToast]
  );

  const updateWallCard = useCallback((cardId: string, patch: Partial<WallBoardCard>) => {
    setState((prev) => ({
      ...prev,
      wallCards: prev.wallCards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
    }));
  }, []);

  const deleteWallCard = useCallback(
    (cardId: string) => {
      setState((prev) => ({
        ...prev,
        wallCards: prev.wallCards.filter((c) => c.id !== cardId),
        wallThreads: prev.wallThreads.filter(
          (t) => t.fromCardId !== cardId && t.toCardId !== cardId
        ),
      }));
      showToast('أُزيلت البطاقة من اللوح');
    },
    [showToast]
  );

  const toggleWallThread = useCallback((fromCardId: string, toCardId: string, color = '#9F3A32') => {
    if (fromCardId === toCardId) return;
    setState((prev) => {
      const existing = prev.wallThreads.find(
        (t) =>
          (t.fromCardId === fromCardId && t.toCardId === toCardId) ||
          (t.fromCardId === toCardId && t.toCardId === fromCardId)
      );
      if (existing) {
        return {
          ...prev,
          wallThreads: prev.wallThreads.filter((t) => t.id !== existing.id),
        };
      }
      return {
        ...prev,
        wallThreads: [
          ...prev.wallThreads,
          { id: `thr_${Date.now()}`, fromCardId, toCardId, color },
        ],
      };
    });
  }, []);

  return {
    state,
    toast,
    showToast,
    updatePreferences,
    createBook,
    placeBookOnDesk,
    returnBookToLibrary,
    updateBook,
    moveBookStartDate,
    deleteBook,
    updateBookPage,
    placeSticker,
    updateSticker,
    deleteSticker,
    addCustomStickerToLibrary,
    updateDayNote,
    toggleDailyBlockComplete,
    addDailyTimeBlock,
    deleteDailyTimeBlock,
    addWallCard,
    updateWallCard,
    deleteWallCard,
    toggleWallThread,
    exportSahifaBackup,
    importSahifaBackup,
  };
}
