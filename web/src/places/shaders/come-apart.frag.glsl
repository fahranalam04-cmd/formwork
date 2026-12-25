//! after <common>
varying vec3 vPlace;
uniform float uGone;

//! before <clipping_planes_fragment>
// small cells go one after the other, each at a random moment, with a bright edge just before
float going = 0.;
if (uGone > 0.) {
  vec3 cell = floor(vPlace / 3.4 + .35 * sin(vPlace.yzx * .6));
  float at = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5453) * .86;
  if (at < uGone) discard;
  going = exp((uGone - at) * 16.);
}

//! before <opaque_fragment>
outgoingLight += vec3(.7, .8, .92) * going * .3;
