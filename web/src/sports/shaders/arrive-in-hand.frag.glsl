//! after <common>
varying float vAlong;
uniform float uShown;

//! before <clipping_planes_fragment>
if (vAlong > uShown * 175. - 2. || uShown <= 0.) discard;
