import { BookLoader } from './BookLoader';

/** Full-screen wait while the 3D desk loads. `progress` (0–1) comes from the desk's real loading steps. */
export function DeskBookLoading({ progress }: { progress?: number }) {
  return (
    <div className="raqim-loading-screen">
      <BookLoader progress={progress} color="#151515" />
    </div>
  );
}
