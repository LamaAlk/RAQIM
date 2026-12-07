/**
 * «تصدير المشهد لبليندر»: saves the desk scene as it is now (shapes, pictures, places, lights, camera)
 * into one .glb file that Blender opens with File → Import → glTF 2.0.
 *
 * What the code paints live each frame (post effects, the sky, half-float maps, render targets)
 * has no picture to save; those maps are set aside for the moment of export and put back.
 */
import * as THREE from 'three';
import type { SceneManager } from './SceneManager';

let active: SceneManager | null = null;
export const setActiveSceneForExport = (m: SceneManager | null) => {
  active = m;
};
export const EXPORT_GLB_EVENT = 'raqim:export-glb';

const savable = (t: unknown): boolean => {
  if (!(t instanceof THREE.Texture)) return false;
  if ((t as THREE.Texture).isRenderTargetTexture || t instanceof THREE.CompressedTexture || t instanceof THREE.DataTexture) return false;
  const img = (t as THREE.Texture).image as unknown;
  return (
    (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0) ||
    (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement && img.width > 0) ||
    (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) ||
    (typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas)
  );
};

export async function exportSceneGlb(): Promise<{ ok: boolean; bytes?: number; error?: string }> {
  const m = active;
  if (!m) return { ok: false, error: 'المشهد ثلاثي الأبعاد غير مفتوح' };
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const restore: Array<() => void> = [];
  const hidden: THREE.Object3D[] = [];
  m.scene.traverse((o) => {
    // helpers and screen-space bits are not part of the room
    if ((o as THREE.Object3D & { isHelper?: boolean }).isHelper || o.type.endsWith('Helper') || o instanceof THREE.Sprite) {
      if (o.visible) {
        o.visible = false;
        hidden.push(o);
      }
      return;
    }
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const rec = mat as unknown as Record<string, unknown>;
      for (const key of Object.keys(rec)) {
        const v = rec[key];
        if (v instanceof THREE.Texture && !savable(v)) {
          rec[key] = null;
          restore.push(() => {
            rec[key] = v;
          });
        }
      }
    }
  });
  const bg = m.scene.background;
  const env = m.scene.environment;
  m.scene.background = null;
  m.scene.environment = null;
  try {
    m.camera.name = m.camera.name || 'raqim_camera';
    const cam = m.camera.clone();
    cam.name = 'cam_current_view';
    m.scene.add(cam);
    restore.push(() => m.scene.remove(cam));
    const data = (await new GLTFExporter().parseAsync(m.scene, {
      binary: true,
      onlyVisible: true,
      maxTextureSize: 2048,
    })) as ArrayBuffer;
    const blob = new Blob([data], { type: 'model/gltf-binary' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `raqim-desk-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.glb`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return { ok: true, bytes: data.byteLength };
  } catch (e) {
    return { ok: false, error: String(e) };
  } finally {
    restore.reverse().forEach((f) => f());
    hidden.forEach((o) => (o.visible = true));
    m.scene.background = bg;
    m.scene.environment = env;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener(EXPORT_GLB_EVENT, () => {
    void exportSceneGlb().then((r) => {
      if (!r.ok) window.alert('تعذّر التصدير: ' + r.error);
    });
  });
}
