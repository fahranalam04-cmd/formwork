//! after <common>
varying float vHeight;
uniform float uRise;

//! before <clipping_planes_fragment>
if (vHeight > uRise) discard;
