import { useEffect, type ReactNode } from 'react';
import type { DeskBinderSection } from './DeskBinderPage';
import type { DeskBookContent } from '../scene/DeskSurfaceProjection';
import type { PreviewCover } from '../scene/RaqimMaterialBridge';
import { MobileShelves, usePhoneWorkspace } from './MobileShelves';
import { UnifiedScene } from './UnifiedScene';

export function DeskPan({ enabled, previewCover, previewSection, onPreviewChange, previewContent, onBookOptions, wallNear, farSide, children }: {
  enabled: boolean;
  previewCover?: PreviewCover;
  previewSection?: DeskBinderSection;
  onPreviewChange?: (open: boolean) => void;
  previewContent?: DeskBookContent;
  onBookOptions?: (id: string) => void;
  wallNear?: ReactNode;
  farSide: ReactNode;
  children: ReactNode;
}) {
  const phone = usePhoneWorkspace();
  const projected = enabled && !phone;
  useEffect(() => {
    onPreviewChange?.(projected);
  }, [projected]); // The callback reflects the calendar state from the render in which the workspace changed.

  if (phone && wallNear) return <MobileShelves board={wallNear} books={farSide}>{children}</MobileShelves>;
  if (!projected) return <>{children}</>;

  return (
    <div data-desk-surface="true" data-desk-projection="3d" data-desk-section={previewSection}
      className="absolute inset-0 z-[3] overflow-hidden">
      <UnifiedScene content={previewContent} onBookOptions={onBookOptions} cover={previewCover} />
      <div className="pointer-events-none invisible absolute inset-0 z-20">
        {children}
      </div>
    </div>
  );
}
