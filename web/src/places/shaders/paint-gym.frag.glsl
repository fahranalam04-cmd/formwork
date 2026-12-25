//! after <common>
uniform float uClear;

//! after <clipping_planes_fragment>
float edge = edgeOf();
// on the way out, whatever stands between the camera and him breaks away first; uClear: how far that reaches
if (uClear > 0.) {
  float before = distance(vWorld, cameraPosition) - uClear - shard() * 24.;
  if (before < 0.) discard;
  edge = max(edge, exp(-before / 4.));
}

//! before <opaque_fragment>
// equipment never outshines the muscle being trained: past a point its highlights level off, so no post glares
float bright = dot(outgoingLight, vec3(.2126, .7152, .0722));
if (bright > .2) outgoingLight *= (.2 + (bright - .2) / (1. + (bright - .2) / .2)) / bright;
outgoingLight += vec3(.55, .70, .88) * edge;
