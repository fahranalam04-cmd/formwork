import { MeshStandardMaterial } from 'three';
import { expect, it } from 'vitest';
import { patchMaterial, patchShader } from '../src/scene/shader-patches';

const SOURCE = '#include <common>\nvoid main() {\n#include <color_fragment>\n}';

it('puts our lines where the heading says', () => {
  const patched = patchShader(
    SOURCE,
    '//! after <common>\nvarying float height;\n//! instead of <color_fragment>\ncolor = red;\n',
  );
  expect(patched).toBe('#include <common>\nvarying float height;\nvoid main() {\ncolor = red;\n}');
});

it('says so when a material has no such place, instead of quietly doing nothing', () => {
  expect(() => patchShader(SOURCE, '//! before <fog_fragment>\nx;')).toThrow('no place');
});

it('two patches on one material both count, and the material gets a name of its own', () => {
  const material = new MeshStandardMaterial();
  patchMaterial(material, 'first', { fragment: '//! after <common>\nfloat a;' });
  patchMaterial(material, 'second', { fragment: '//! after <common>\nfloat b;' });
  const shader = { vertexShader: '', fragmentShader: SOURCE, uniforms: {} };
  material.onBeforeCompile(shader as never, null as never);
  expect(shader.fragmentShader).toContain('float a;');
  expect(shader.fragmentShader).toContain('float b;');
  expect(material.customProgramCacheKey()).toContain('second, first');
});
