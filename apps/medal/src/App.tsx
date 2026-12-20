import { useEffect, useRef, useState } from 'react';
import {
  LEATHER_PALETTES,
  type LeatherPalette,
  type MetalId,
} from './data/keychainConfig';
import { RenderShowcase } from './components/RenderShowcase';
import { InteractiveViewer3D, type MedalProjectData } from './components/InteractiveViewer3D';
import { Home } from 'lucide-react';
import { getProject, startScreenUrl, type StoredProject } from './projects';

type ViewMode = 'showcase' | 'interactive';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('showcase');
  const [initialStudioMode, setInitialStudioMode] = useState<'procedural' | 'sculpted'>('procedural');
  const [palette, setPalette] = useState<LeatherPalette>(LEATHER_PALETTES[0]);
  const [metalId, setMetalId] = useState<MetalId>(LEATHER_PALETTES[0].defaultMetal);
  const [uploadedImage, setUploadedImage] = useState<{ url: string; name: string } | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const uploadUrlRef = useRef<string | null>(null);
  const [project, setProject] = useState<StoredProject<MedalProjectData> | null>(null);

  // opened from «مشاريعي» on the start screen: ?project=<id> → its palette and metal first, then the studio restores the rest
  useEffect(() => {
    const q = new URLSearchParams(window.location.search), id = q.get('project');
    if (!id) {
      if (q.has('studio')) setViewMode('interactive');   // «استوديو الميدالية» on the start screen
      return;
    }
    getProject<MedalProjectData>(id).then((p) => {
      if (!p || p.kind !== 'medal') return;
      const pal = LEATHER_PALETTES.find((x) => x.id === p.data.paletteId);
      if (pal) setPalette(pal);
      setMetalId(p.data.metalId);
      setInitialStudioMode(p.data.studioMode);
      setProject(p);
      setViewMode('interactive');
    });
  }, []);

  useEffect(() => {
    return () => {
      if (uploadUrlRef.current) {
        URL.revokeObjectURL(uploadUrlRef.current);
      }
    };
  }, []);

  const handleSelectPalette = (next: LeatherPalette) => {
    setPalette(next);
    setMetalId(next.defaultMetal);
  };

  const openViewer = (mode: 'procedural' | 'sculpted') => {
    setInitialStudioMode(mode);
    setViewMode('interactive');
  };

  const handleGlobalImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadUrlRef.current) {
      URL.revokeObjectURL(uploadUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    uploadUrlRef.current = url;
    setUploadedImage({ url, name: file.name });
    setInitialStudioMode('sculpted');
    setViewMode('interactive');
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#F5F3EF] text-[#1C1917]">
      {/* Global image picker for launching directly into 3D sculpting from the showcase */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleGlobalImageSelected}
        className="hidden"
      />

      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-[#1C1917]/10 bg-[#F5F3EF]/95 px-6 lg:px-10">
        {/* Zone 1: back to the start screen (books / medals), then the wordmark */}
        <div className="flex items-center gap-3 shrink-0">
        <a
          href={startScreenUrl()}
          title="الرجوع لشاشة البداية: الكتب والميداليات"
          className="flex items-center gap-1.5 rounded-lg bg-[#ECE8E0] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#E2DDD3]"
        >
          <Home className="h-4 w-4" />
          <span>المولّدات</span>
        </a>
        <button
          type="button"
          onClick={() => setViewMode('showcase')}
          className="font-display text-xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
        >
          ميدالية البلد الأمين
        </button>
        </div>

        {/* Zone 2: Clean text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
          <button
            type="button"
            onClick={() => setViewMode('showcase')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
              viewMode === 'showcase'
                ? 'border-[#1C1917] text-[#1C1917]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            الصور الواقعية
          </button>
          <button
            type="button"
            onClick={() => openViewer('procedural')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
              viewMode === 'interactive'
                ? 'border-[#1C1917] text-[#1C1917]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            المجسم التفاعلي
          </button>
        </nav>

        {/* Zone 3: Single primary action button */}
        <button
          type="button"
          onClick={() =>
            viewMode === 'showcase'
              ? openViewer('procedural')
              : setViewMode('showcase')
          }
          className="rounded-lg bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#F5F3EF] transition-colors hover:bg-[#332E2B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {viewMode === 'showcase' ? 'عرض ثلاثي الأبعاد 360°' : 'العودة للصور'}
        </button>
      </header>

      {/* Active Workspace */}
      {viewMode === 'showcase' ? (
        <>
          <RenderShowcase
            selectedPalette={palette}
            onSelectPalette={handleSelectPalette}
            onOpenInteractive3D={() => openViewer('procedural')}
            onOpenSculptor={() => openViewer('sculpted')}
            onUploadNewImage={() => uploadInputRef.current?.click()}
          />
          <footer className="mt-16 border-t border-[#1C1917]/10 px-6 py-8 text-center text-xs text-[#78716C]">
            <span>تحويل رقمي ثلاثي الأبعاد من التصميم الأصلي</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>جلد طبيعي محبب وإكسسوارات معدنية مصقولة</span>
          </footer>
        </>
      ) : (
        <InteractiveViewer3D
          key={`${initialStudioMode}-${uploadedImage?.url ?? 'default'}-${project?.id ?? ''}`}
          initialProject={project}
          palette={palette}
          onSelectPalette={handleSelectPalette}
          metalId={metalId}
          onSelectMetal={setMetalId}
          initialMode={initialStudioMode}
          initialImageUrl={uploadedImage?.url ?? null}
          initialImageName={uploadedImage?.name ?? null}
        />
      )}
    </div>
  );
}
