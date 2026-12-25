import type { Material, WebGLProgramParametersWithUniforms } from 'three';

type Shader = Pick<WebGLProgramParametersWithUniforms, 'vertexShader' | 'fragmentShader' | 'uniforms'>;

/**
 * three.js builds the program for a material out of named pieces ("#include <common>" and so on). To give a
 * material something extra, our own lines go before, after or instead of one of those pieces. The .glsl files say
 * where with headings:
 *
 *     //! after <common>
 *     varying float height;
 */
export function patchShader(source: string, patches: string): string {
  for (const section of patches.split(/^\/\/! /m).slice(1)) {
    const end = section.indexOf('\n');
    const heading = section.slice(0, end).trim();
    const lines = section.slice(end + 1).trimEnd();
    const [, where, piece] = heading.match(/^(before|after|instead of) <(\w+)>$/) ?? [];
    const include = `#include <${piece}>`;
    if (!where || !source.includes(include)) {
      throw new Error(`this material has no place "${heading}"`);
    }
    const parts = { before: [lines, include], after: [include, lines], 'instead of': [lines] }[where] ?? [];
    source = source.replace(include, () => parts.join('\n'));
  }
  return source;
}

/**
 * Adds our own lines and values to a material, on top of any that were added before. `name` must be different for
 * every different set of lines: three.js shares one program between materials that look the same to it.
 */
export function patchMaterial(
  material: Material,
  name: string,
  patches: { vertex?: string; fragment?: string; uniforms?: Shader['uniforms'] },
): void {
  const addEarlierLines = material.onBeforeCompile;
  const earlierName = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    addEarlierLines.call(material, shader, renderer);
    Object.assign(shader.uniforms, patches.uniforms);
    shader.vertexShader = patchShader(shader.vertexShader, patches.vertex ?? '');
    shader.fragmentShader = patchShader(shader.fragmentShader, patches.fragment ?? '');
  };
  material.customProgramCacheKey = () => `${name}, ${earlierName}`;
}
