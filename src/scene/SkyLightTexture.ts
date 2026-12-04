import * as THREE from 'three';

export function makeSkyLightTexture(source: THREE.DataTexture, tint: THREE.Color, opacity: number, fill: THREE.Color) {
  const { data, width, height } = source.image as { data: Float32Array; width: number; height: number };
  const output = new Uint16Array(data.length);
  const red = tint.r * opacity, green = tint.g * opacity, blue = tint.b * opacity;
  const baseRed = fill.r * (1 - opacity), baseGreen = fill.g * (1 - opacity), baseBlue = fill.b * (1 - opacity);
  const white = THREE.DataUtils.toHalfFloat(1);
  const half = (value: number) => THREE.DataUtils.toHalfFloat(Math.min(65504, Math.max(0, value)));
  for (let i = 0; i < data.length; i += 4) {
    output[i] = half(data[i] * red + baseRed);
    output[i + 1] = half(data[i + 1] * green + baseGreen);
    output[i + 2] = half(data[i + 2] * blue + baseBlue);
    output[i + 3] = white;
  }
  const texture = new THREE.DataTexture(output, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.flipY = source.flipY;
  texture.needsUpdate = true;
  return texture;
}
