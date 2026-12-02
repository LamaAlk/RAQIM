# Graph Report - src  (2026-12-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1676 nodes · 4400 edges · 73 communities (67 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0dd3466c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StatsView.tsx
- SceneStudio.tsx
- StickerLibraryModal.tsx
- PlansManagementView.tsx
- storage.ts
- DeskBooks.tsx
- raqimIndexedDb.ts
- readyTextures.ts
- cloud.ts
- types.ts
- Whiteboard.tsx
- ref_lucide_react
- CloudSession.tsx
- AtelierLeftRail
- FamilySharingView.tsx
- AccountModal.tsx
- ElementStudio.tsx
- AyahFlowCanvas.tsx
- DailyCircleView.tsx
- CalendarView
- SahifaDial.tsx
- DuasView
- WelcomeGate.tsx
- leatherFurPbrEngines.ts
- AppState
- App.tsx
- DuasView.tsx
- DailyGanttTimelineRail.tsx
- RibbonEditor.tsx
- exportTools.ts
- AmbientLightLayer.tsx
- NotebookRibbons.tsx
- RaqimNavPill.tsx
- AtelierLeftRail.tsx
- tactilePbrEngine.ts
- AppLeftRail.tsx
- proceduralMaterials.ts
- pdfDuas.ts
- SahifaAddBar.tsx
- CalendarView.tsx
- QuranView.tsx
- VerseCardsPanel.tsx
- DeskCornerButtons.tsx
- PlansStrap.tsx
- main.tsx
- CameraRig
- DeviceFontMenu.tsx
- ref_react
- ProjectNotebookView
- SvgEffects.tsx
- firebase.ts
- MisbahaView
- playPaperRustleSound
- ElementStudio
- MaterialsFolder
- sahifaViews.ts
- ref_react_dom
- DialPanels.tsx
- TarteelOverlay.tsx
- MisbahaView.tsx
- fullscreen.ts
- jumpTo
- ElementsDial.tsx
- ArchiveTableModal
- AlphaOverlayControl.tsx
- removeBackground
- addPlainTextBox
- PageRail.tsx
- SoundPlayer
- startDrag
- KeyboardLock
- formatTimer

## God Nodes (most connected - your core abstractions)
1. `CalendarView()` - 91 edges
2. `AppState` - 55 edges
3. `DuasView()` - 53 edges
4. `AtelierLeftRail()` - 48 edges
5. `sb()` - 47 edges
6. `check()` - 32 edges
7. `App()` - 32 edges
8. `PlansManagementView()` - 32 edges
9. `ProjectNotebookView()` - 30 edges
10. `CloudSessionProvider()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `FamilySharingViewProps` --references--> `AppState`  [EXTRACTED]
  components/FamilySharingView.tsx → types.ts
- `MisbahaViewProps` --references--> `AppState`  [EXTRACTED]
  components/MisbahaView.tsx → types.ts
- `SyncModalProps` --references--> `AppState`  [EXTRACTED]
  components/SyncModal.tsx → types.ts
- `handleUploadCustomRibbonShape()` --calls--> `processCustomRibbonShapeFile()`  [EXTRACTED]
  components/AtelierLeftRail.tsx → utils/stickerProcessor.ts
- `handleUploadRibbonCharm()` --calls--> `processCustomRibbonShapeFile()`  [EXTRACTED]
  components/AtelierLeftRail.tsx → utils/stickerProcessor.ts

## Import Cycles
- 2-file cycle: `components/RibbonEditor.tsx -> components/RibbonsPanel.tsx -> components/RibbonEditor.tsx`

## Communities (73 total, 6 thin omitted)

### Community 0 - "StatsView.tsx"
Cohesion: 0.06
Nodes (46): BookKhatmah2DChart(), BookKhatmah2DChartProps, LUXE, MiniAreaSparkline(), MiniDonutRing(), MushafPageIllustration(), SilverShieldIcon(), StatsView() (+38 more)

### Community 1 - "SceneStudio.tsx"
Cohesion: 0.09
Nodes (45): Card(), FileBtn(), FRAME_COLORS, FRAME_DEFAULTS, FRAME_LABELS, FrameCard(), set(), FrameKey (+37 more)

### Community 2 - "StickerLibraryModal.tsx"
Cohesion: 0.10
Nodes (40): PlaceLibraryStickerPayload, StagedCutoutItem, StickerLibraryModal(), dk(), handleBatchFilesSelected(), handleExtractSheetBatch(), handleReprocessStagedCutouts(), processRawImageToCutout() (+32 more)

### Community 3 - "PlansManagementView.tsx"
Cohesion: 0.08
Nodes (35): DraftDhikrTask, GOAL_META, inferCategory(), PlansManagementView(), buildSurahSelectionItem(), getTaskTypeLabel(), handleAdvanceProjectTask(), handleApplyParsedToBuilder() (+27 more)

### Community 4 - "storage.ts"
Cohesion: 0.09
Nodes (40): handleSelectCity(), DEDICATION, SyncModal(), handleExport(), handleImport(), handleImportStyles(), handleImportUserData(), handleResetTemplate() (+32 more)

### Community 5 - "DeskBooks.tsx"
Cohesion: 0.08
Nodes (37): BOOK_CLOTH_COLORS, clothOf(), CoverFace(), coverStyle(), CoverTexture(), DEFAULT_DESK_BOOKS, DeskBooks(), closeBook() (+29 more)

### Community 6 - "raqimIndexedDb.ts"
Cohesion: 0.10
Nodes (41): OwnerDataSyncModal(), handleClearIndexedDb(), handleConnectRaqimDirectory(), handleConvertPhotosToStickers(), handleDataImport(), handleDeletePhoto(), handleExportLamaJson(), handleImportWholeRaqimFiles() (+33 more)

### Community 7 - "readyTextures.ts"
Cohesion: 0.06
Nodes (14): DropTarget, ITEMS, LABEL, patternBackground(), PatternKind, PATTERNS, svg(), DESK_BOOK_MATERIAL_EVENT (+6 more)

### Community 8 - "cloud.ts"
Cohesion: 0.09
Nodes (36): addFriend(), CloudProfile, CloudUser, DEFAULT_FLAGS, followPlan(), FriendRecord, getPlanPerms(), giftSticker() (+28 more)

### Community 9 - "types.ts"
Cohesion: 0.08
Nodes (40): AtelierLeftRailProps, DailyCircleViewProps, DailyGanttTimelineRailProps, NOTEBOOK_RIBBON_EVENT, NotebookRibbonAction, RIBBONS_PANEL_EVENT, AR_DIGITS, BUILTIN_ATELIER_STAMPS (+32 more)

### Community 10 - "Whiteboard.tsx"
Cohesion: 0.08
Nodes (36): CARD_COLORS, leanAt(), mix(), OLD_PIN_COLORS, PIN_COLORS, PushPin(), Sel, THREAD_COLORS (+28 more)

### Community 11 - "ref_lucide_react"
Cohesion: 0.11
Nodes (32): answerPasswordReset(), deleteFlag(), deleteInboxItem(), FlagDef, flagHallKey(), isHallOpen(), markInboxRead(), parseHallKey() (+24 more)

### Community 12 - "CloudSession.tsx"
Cohesion: 0.12
Nodes (37): changePassword(), check(), compressImageDataUrl(), createMyProfile(), deletePost(), getMyProfile(), getProfile(), isAdminUser() (+29 more)

### Community 13 - "AtelierLeftRail"
Cohesion: 0.08
Nodes (27): handleBrowse(), AtelierLeftRail(), clearSurfaceMaterials(), clearTextureOverlay(), colorOfTarget(), commitCoverChange(), getTargetBgConfig(), handleAddGalleryImageForTarget() (+19 more)

### Community 14 - "FamilySharingView.tsx"
Cohesion: 0.10
Nodes (29): AyahSectionTabIcon(), FamilySharingView(), addActionLog(), commitNewMember(), handleAddWirdToGroup(), handleCreateDua(), handleCreateGroup(), handleCreateLog() (+21 more)

### Community 15 - "AccountModal.tsx"
Cohesion: 0.16
Nodes (34): clearResetTicket(), getRecoveryContact(), loadResetTicket(), logout(), passwordResetStatus(), removeFriend(), updateMyProfile(), useCloudSession() (+26 more)

### Community 16 - "ElementStudio.tsx"
Cohesion: 0.07
Nodes (26): CoverInfo, CSS_TEX, FOCUS_TAB, PLATE_FONTS, PLATE_SHAPES, Pose, POSE0, StudioAdapter (+18 more)

### Community 17 - "AyahFlowCanvas.tsx"
Cohesion: 0.12
Nodes (32): ActivePlaybackInfo, AR_INDIC, AyahFlowCanvas, AyahFlowCanvasProps, AyahPickerTarget, FlowAyahBracket(), FlowReciterSwapIcon(), FlowSurahRosette() (+24 more)

### Community 18 - "DailyCircleView.tsx"
Cohesion: 0.10
Nodes (27): ANGLES, assignThreeLevels(), buildSliceBandPath(), CustomRadialTask, DailyCircleView(), DAY_NAMES_AR, DEFAULT_VIEW_OPTS, edgeScale() (+19 more)

### Community 19 - "CalendarView"
Cohesion: 0.09
Nodes (19): addDaysToIso(), CalendarView(), activatePlanOnDate(), dk(), getBarColors(), getSessionEventColors(), handleApplyAtelierPreset(), handleApplyCoverToAllBooks() (+11 more)

### Community 20 - "SahifaDial.tsx"
Cohesion: 0.12
Nodes (25): DialButton(), DialRailButtons(), pt(), SahifaDial(), angleOf(), cancelClose(), choose(), pickNow() (+17 more)

### Community 21 - "DuasView"
Cohesion: 0.08
Nodes (17): AyahNumberRosette(), DuaHandsTabIcon(), DuasView(), applyBgTokens(), handleCopyDua(), handleCopyText(), handleCreateVerse(), handleOpenSurahAyahInQuran() (+9 more)

### Community 22 - "WelcomeGate.tsx"
Cohesion: 0.15
Nodes (26): addFriendByCode(), CloudError, codeToEmail(), completePasswordReset(), loginWithCode(), lookupCode(), MIN_PASSWORD_LENGTH, randomToken() (+18 more)

### Community 23 - "leatherFurPbrEngines.ts"
Cohesion: 0.12
Nodes (27): NotebookCoverType, PbrCoverEngineMode, alphaImageElementCache, alphaOverlayRenderCache, BabylonPbrContext, buildAlphaOverlayPbrMap(), buildNormalAndRoughnessFromLightMap(), buildProceduralCoverMaps() (+19 more)

### Community 24 - "AppState"
Cohesion: 0.10
Nodes (25): ProviderProps, SharedLibrary, AppLeftRailProps, ArchiveTableModalProps, DuasViewProps, HeaderProps, ViewPerspective, InputsPageProps (+17 more)

### Community 25 - "App.tsx"
Cohesion: 0.15
Nodes (22): App(), EMPTY_SYNCED_BUNDLE, mergeUniqueById(), CalendarViewProps, OutputsPage(), OutputsPageProps, PrivacyPickerProps, StatsViewSection (+14 more)

### Community 26 - "DuasView.tsx"
Cohesion: 0.09
Nodes (23): AlphaOverlayControl(), AyahFlowCanvasHandle, AR_INDIC, AyahBracketOrnament(), BismillahCalligraphy(), getEveryAyahAudioUrl(), LibrarySection, MisbahaTabIcon() (+15 more)

### Community 27 - "DailyGanttTimelineRail.tsx"
Cohesion: 0.15
Nodes (23): AR_DIGITS, DailyGanttTimelineRail(), handleAttachPhotoToHour(), handleDeleteEntry(), handleSaveSlotEntry(), openAddFormAt(), saveTimelineEntriesForDay(), DURATION_QUICK_OPTIONS (+15 more)

### Community 28 - "RibbonEditor.tsx"
Cohesion: 0.12
Nodes (19): editorTransform(), ensureStrapFont(), NotebookRibbons(), slot(), RIBBON_COLORS, TINT, CHECK, editPicture() (+11 more)

### Community 29 - "exportTools.ts"
Cohesion: 0.16
Nodes (23): handleExportAsHtml(), handlePrepareForGitHub(), handleWriteOrExportModularRaqim(), buildModularRaqimFiles(), registerMediaAsset(), captureSelfStandaloneHtml(), collectActiveStylesCss(), csvCell() (+15 more)

### Community 30 - "AmbientLightLayer.tsx"
Cohesion: 0.14
Nodes (19): AmbientLightLayer, band(), hole(), On, ON, pool(), POS, SceneLight() (+11 more)

### Community 31 - "NotebookRibbons.tsx"
Cohesion: 0.15
Nodes (19): defaultSlot(), loadedFonts, MAX_NOTEBOOK_PAGES, nextSectionName(), isHome(), sectionEndSpread(), showSetOf(), toAr() (+11 more)

### Community 32 - "RaqimNavPill.tsx"
Cohesion: 0.10
Nodes (13): Art(), Box, grow(), inside(), LIBRARY_SECTIONS, LibraryPick, MARKS, NAMES (+5 more)

### Community 33 - "AtelierLeftRail.tsx"
Cohesion: 0.09
Nodes (21): AR_DIGITS, AtelierDrawerTab, addToUserLibrary(), DESIGN_CATEGORY_SECTIONS, DesignCategoryTab, INK_COLOR_SWATCHES, Loaded4kTextureInfo, NOTEBOOK_FONTS (+13 more)

### Community 34 - "tactilePbrEngine.ts"
Cohesion: 0.12
Nodes (18): handleLoad4kTexture(), activeObjectUrls, buildTactilePbrMapBundle(), renderOne(), computeLayeredShadowPhysics(), dataUrlToBlobUrl(), DEFAULT_TACTILE_PBR_SETTINGS, getKeyLightVector3() (+10 more)

### Community 35 - "AppLeftRail.tsx"
Cohesion: 0.21
Nodes (18): AppLeftRail(), BookmarkLibraryIcon(), Divider(), MenuItem(), MisbahaBeadsNavIcon(), OpenMushafIcon(), RailTooltips(), setAmbient() (+10 more)

### Community 36 - "proceduralMaterials.ts"
Cohesion: 0.23
Nodes (18): addGrain(), cache, drawCloth(), drawFur(), drawLeather(), drawNap(), drawPaper(), drawWood() (+10 more)

### Community 37 - "pdfDuas.ts"
Cohesion: 0.15
Nodes (17): FramedDuaCard(), renderSingleFramePage(), FramedDuaCardProps, CustomDuaItem, DuaStylePreferences, DUA_BG_SWATCHES, DUA_FONT_COLOR_SWATCHES, DUA_FRAME_BACKGROUNDS (+9 more)

### Community 38 - "SahifaAddBar.tsx"
Cohesion: 0.16
Nodes (16): handleCanvasPointerMove(), BrushPreview(), Item, Pt, SahifaAddBar(), SahifaAddBarProps, DialAnchor, drawPenPreview() (+8 more)

### Community 39 - "CalendarView.tsx"
Cohesion: 0.15
Nodes (17): AR_INDIC_DIGITS, DEFAULT_CAL_PREFS, DraftPlanTask, GanttBar, GanttTrack, WEEKDAY_EN_SHORT, WEEKDAY_NAMES_AR, WEEKDAY_SHORT_AR (+9 more)

### Community 40 - "QuranView.tsx"
Cohesion: 0.16
Nodes (13): ARABIC_INDIC, QuranView(), toArIndic(), SvgAyahRosette(), SvgSurahHeader(), PageLog, fetchQuranPage(), getJuzForPage() (+5 more)

### Community 41 - "VerseCardsPanel.tsx"
Cohesion: 0.22
Nodes (16): DraggedVerse, VERSE_DRAG_MIME, Props, toDragged(), VerseCardsPanel(), addFromQuran(), LibraryVerseItem, fetchSurahVerses() (+8 more)

### Community 42 - "DeskCornerButtons.tsx"
Cohesion: 0.25
Nodes (15): DeskCornerButtons(), isFullscreen(), enter(), FS_LOCK_EVENT, holdEsc(), installFullscreenLock(), back(), onChange() (+7 more)

### Community 43 - "PlansStrap.tsx"
Cohesion: 0.21
Nodes (11): PlansStrap(), StrapBandTint(), CharmArt(), CharmThumb(), RIBBON_CHARMS, RibbonCharm(), RibbonCharmId, FONT_STACKS (+3 more)

### Community 44 - "main.tsx"
Cohesion: 0.15
Nodes (6): ErrorBoundary, ErrorBoundaryState, editable(), installAppFeel(), cleanupLegacyStorage(), dropBigUrls()

### Community 45 - "CameraRig"
Cohesion: 0.20
Nodes (14): CameraRig(), asJson(), copy(), download(), range(), start(), stop(), CamPose (+6 more)

### Community 46 - "DeviceFontMenu.tsx"
Cohesion: 0.24
Nodes (14): DeviceFontMenu(), handleFetchLocalFonts(), handleUploadFiles(), DeviceFontMenuProps, DeviceFontEntry, getCachedLocalApiFonts(), loadSavedUploadedFonts(), openFontDb() (+6 more)

### Community 47 - "ref_react"
Cohesion: 0.22
Nodes (7): CoverEditor(), readPhoto(), CoverItemView(), NotebookCoverItems(), WallLamp(), WallSurface(), NotebookCoverItem

### Community 48 - "ProjectNotebookView"
Cohesion: 0.23
Nodes (10): SeamlessAlphaPbrLayer(), ProjectNotebookView(), getPlanTaskGroupsLabel(), handleCanvasPointerDown(), handleCanvasPointerUp(), handleEditorBlurOrInput(), handleRemovePageSticker(), handleRemovePhoto() (+2 more)

### Community 49 - "SvgEffects.tsx"
Cohesion: 0.14
Nodes (8): AyahRosetteProps, ContourWavesProps, CornerFlourishProps, IslamicRosetteProps, LuminousProgressProps, SurahHeaderProps, SvgFilterDefs(), SvgRosaryRingProps

### Community 50 - "firebase.ts"
Cohesion: 0.14
Nodes (4): LocalUserIdentity, OWNER_ADMIN_EMAIL, SharedGoalSummary, GoalVisibility

### Community 51 - "MisbahaView"
Cohesion: 0.18
Nodes (4): InputsPage(), MisbahaView(), handleIncrement(), trackIncrementSession()

### Community 52 - "playPaperRustleSound"
Cohesion: 0.23
Nodes (12): handleAddHashtagInNotebook(), handleAddNewSpreadInNotebook(), handleAddPhotoToNotebook(), handleAddStickerToNotebook(), handleAddStickyNoteToNotebook(), handlePatchActiveNotebook(), handleRemoveHashtagInNotebook(), handleSwitchSpreadInNotebook() (+4 more)

### Community 53 - "ElementStudio"
Cohesion: 0.23
Nodes (9): ElementStudio(), applyUrl(), onFiles(), setEdge(), BoardStyle, DEFAULT, getBoardStyle(), setBoardStyle() (+1 more)

### Community 54 - "MaterialsFolder"
Cohesion: 0.24
Nodes (10): MaterialsFolder(), apply(), moveToRow(), onDown(), onMove(), onUp(), sw(), surfaceAt() (+2 more)

### Community 55 - "sahifaViews.ts"
Cohesion: 0.24
Nodes (9): buildSahifaView(), BuiltView, DEFAULT_PLAN_SHARING, projectFor(), stripDataImages(), ViewLevel, ROWS, DailyTimelineEntry (+1 more)

### Community 56 - "ref_react_dom"
Cohesion: 0.20
Nodes (5): PullLift(), StrapHead(), PULL_PX, StrapName(), useStrapPull()

### Community 57 - "DialPanels.tsx"
Cohesion: 0.33
Nodes (9): KINDS, LibraryPanel(), PenLegendPanel(), PenPreview(), place(), PresetKind, SavedLook, useDismiss() (+1 more)

### Community 58 - "TarteelOverlay.tsx"
Cohesion: 0.28
Nodes (6): getTarteelHtml(), TAB_LABEL, TarteelMode, TarteelOverlay(), pickTab(), TITLES

### Community 59 - "MisbahaView.tsx"
Cohesion: 0.36
Nodes (5): MisbahaViewProps, NineDotsMisbaha(), NineDotsMisbahaProps, MisbahaItem, soundPlayer

### Community 60 - "fullscreen.ts"
Cohesion: 0.28
Nodes (8): canFullscreen(), FsDoc, FsEl, toggleFullscreen(), installUiFeedback(), once(), onFsChange(), tryFullscreen()

### Community 61 - "jumpTo"
Cohesion: 0.33
Nodes (7): endH(), jumpTo(), ease(), step(), openBoardAction(), openBoardPanel(), requestWhiteboard()

### Community 62 - "ElementsDial.tsx"
Cohesion: 0.40
Nodes (4): ELEMENT_SPOTS, ElementsDial(), cancel(), later()

### Community 64 - "AlphaOverlayControl.tsx"
Cohesion: 0.60
Nodes (4): AlphaOverlayControlProps, SeamlessAlphaPbrLayerProps, AlphaTextureOverlayConfig, AlphaPbrOverlayResult

### Community 65 - "removeBackground"
Cohesion: 0.60
Nodes (5): removeBackground(), at(), edge(), near(), push()

### Community 66 - "addPlainTextBox"
Cohesion: 0.50
Nodes (4): addPlainTextBox(), openNotebookNow(), pickBrush(), setPenKind()

### Community 67 - "PageRail.tsx"
Cohesion: 0.50
Nodes (3): PageRail(), PageRailProps, PageRailSlotContext

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CalendarView()` connect `CalendarView` to `StatsView.tsx`, `SceneStudio.tsx`, `StickerLibraryModal.tsx`, `PlansManagementView.tsx`, `storage.ts`, `DeskBooks.tsx`, `cloud.ts`, `Whiteboard.tsx`, `AtelierLeftRail`, `ElementStudio.tsx`, `DailyCircleView.tsx`, `SahifaDial.tsx`, `leatherFurPbrEngines.ts`, `App.tsx`, `DailyGanttTimelineRail.tsx`, `exportTools.ts`, `AmbientLightLayer.tsx`, `AtelierLeftRail.tsx`, `tactilePbrEngine.ts`, `proceduralMaterials.ts`, `SahifaAddBar.tsx`, `CalendarView.tsx`, `CameraRig`, `ref_react`, `ProjectNotebookView`, `playPaperRustleSound`, `ElementStudio`, `MaterialsFolder`, `DialPanels.tsx`, `jumpTo`, `ElementsDial.tsx`, `addPlainTextBox`, `PageRail.tsx`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **Should `StatsView.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05576441102756892 - nodes in this community are weakly interconnected._
- **Why does `AtelierLeftRail()` connect `AtelierLeftRail` to `AtelierLeftRail.tsx`, `proceduralMaterials.ts`, `DeskBooks.tsx`, `CalendarView.tsx`, `PlansStrap.tsx`, `DeviceFontMenu.tsx`, `ElementStudio.tsx`, `CalendarView`, `ElementStudio`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Should `SceneStudio.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09219858156028368 - nodes in this community are weakly interconnected._
- **Why does `AppState` connect `AppState` to `StatsView.tsx`, `PlansManagementView.tsx`, `storage.ts`, `raqimIndexedDb.ts`, `cloud.ts`, `types.ts`, `ref_lucide_react`, `CloudSession.tsx`, `FamilySharingView.tsx`, `AccountModal.tsx`, `App.tsx`, `DuasView.tsx`, `exportTools.ts`, `AppLeftRail.tsx`, `CalendarView.tsx`, `QuranView.tsx`, `MisbahaView`, `sahifaViews.ts`, `MisbahaView.tsx`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `StickerLibraryModal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09574468085106383 - nodes in this community are weakly interconnected._
- **Should `PlansManagementView.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07770582793709528 - nodes in this community are weakly interconnected._