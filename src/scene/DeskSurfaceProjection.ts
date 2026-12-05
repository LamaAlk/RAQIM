import { Matrix4, Vector3, Vector4 } from 'three';
import type { SceneManager } from './SceneManager';

export type DeskBookContent = {
  notebook: { index: number; count: number; closed: boolean };
  books: import('../types').DeskBook[];
  onSpread: (index: number) => void;
  onNotebookClosed: (closed: boolean) => void;
  onBinderOpen: () => void;
  onNotebookPages: () => void;
  onNotebookPlans: () => void;
  renderedSpread: boolean;
  onBookChange?: (book: import('../types').DeskBook) => void;
};

const surfaces = [
  { id: 'calendar', objectId: 'calendar', left: -.95, top: -.74, width: 1.9, depth: 1.55, height: .0645 },
  { id: 'notebook', objectId: 'notebook', left: -1.19, top: -.66, width: 2.38, depth: 1.32, height: .107 },
  { id: 'side-book', left: -.93, top: -.68, width: 1.86, depth: 1.36, height: .108 },
  { id: 'book-ribbon', left: .04, top: -.77, width: .41, depth: .3, height: .118 },
  { id: 'binder', objectId: 'binder-sample', left: -.09, top: -.475, width: .67, depth: .95, height: .089 },
] as const;

export function projectDeskSurfaces(scene: SceneManager, desk: HTMLElement) {
  const view = new Matrix4();
  const projection = new Matrix4();
  const origin = new Vector4();
  const across = new Vector4();
  const down = new Vector4();
  const localCamera = new Vector3();
  const mounted = new Set<HTMLElement>();

  const project = () => {
    scene.camera.updateMatrixWorld();
    view.multiplyMatrices(scene.camera.projectionMatrix, scene.camera.matrixWorldInverse);
    const halfWidth = scene.renderer.domElement.clientWidth / 2;
    const halfHeight = scene.renderer.domElement.clientHeight / 2;

    for (const element of desk.querySelectorAll<HTMLElement>('[data-desk-projected]')) {
      const surface = surfaces.find(item => item.id === element.dataset.deskProjected);
      if (!surface) continue;
      const object = scene.objects.get('objectId' in surface ? surface.objectId : element.dataset.deskObject ?? '');
      if (!element || !object) continue;
      const { offsetWidth, offsetHeight } = element;
      if (!offsetWidth || !offsetHeight) continue;
      object.updateWorldMatrix(true, false);
      projection.multiplyMatrices(view, object.matrixWorld);
      origin.set(surface.left, surface.height, surface.top, 1).applyMatrix4(projection);
      across.set(surface.width, 0, 0, 0).applyMatrix4(projection);
      down.set(0, 0, surface.depth, 0).applyMatrix4(projection);
      const facing = object.worldToLocal(localCamera.copy(scene.camera.position)).y > surface.height;
      const inFront = Math.min(origin.w, origin.w + across.w, origin.w + down.w, origin.w + across.w + down.w) > scene.camera.near;
      const matrix = facing && inFront
        ? `matrix3d(${[
          halfWidth * (across.x + across.w) / offsetWidth, halfHeight * (across.w - across.y) / offsetWidth, 0, across.w / offsetWidth,
          halfWidth * (down.x + down.w) / offsetHeight, halfHeight * (down.w - down.y) / offsetHeight, 0, down.w / offsetHeight,
          0, 0, 1, 0,
          halfWidth * (origin.x + origin.w), halfHeight * (origin.w - origin.y), 0, origin.w,
        ].join(',')})`
        : '';
      const style = element.style;
      if (matrix && style.getPropertyValue('--desk-projection') !== matrix) style.setProperty('--desk-projection', matrix);
      element.toggleAttribute('data-desk-projection-visible', !!matrix);
      mounted.add(element);
    }
    for (const element of mounted) if (!element.isConnected) mounted.delete(element);
  };

  scene.onFrame = project;
  return () => {
    scene.onFrame = undefined;
    for (const element of mounted) {
      element.removeAttribute('data-desk-projection-visible');
      element.style.removeProperty('--desk-projection');
    }
  };
}
