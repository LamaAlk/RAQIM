export interface LibraryVerseItem {
  id: string;
  groupNumber: number;
  groupLabel: string;
  text: string;
  surahRef: string;
  surahNumber?: number;
  ayahNumber?: number;
  surahName?: string;
  pageNumber?: number;
  imageUrl?: string;
}

export interface LibraryDhikrItem {
  id: string;
  shortTitle: string;
  text: string;
  defaultRepeat: number;
  detail?: string;
  imageUrl?: string;
}
