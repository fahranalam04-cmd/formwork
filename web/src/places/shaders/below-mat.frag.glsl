//! after <common>
uniform float uFloor;

//! before <clipping_planes_fragment>
if (vWorld.y < uFloor) discard; // nothing below the mat
