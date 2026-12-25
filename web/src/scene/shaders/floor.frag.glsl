// The platform he stands on: a pool of light, his shadow, and thin rings drawn into the floor.
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 onFloor;
uniform vec3 colour;
uniform float strength; // 0 the floor is gone
uniform float rings;    // 0 no rings, for places with a floor of their own
uniform float reach;    // the rings are drawn outwards up to here, in centimetres
uniform float wave;     // where the ripple of the last plate landing is
uniform float surge;    // how strong that ripple is

// a line of a set thickness that stays crisp from any distance
float line(float d, float thickness) {
  float pixel = max(fwidth(d), 1e-4);
  return (1. - smoothstep(thickness, thickness + pixel * 1.4, abs(d))) * min(1., thickness * 3. / pixel);
}

void main() {
  float r = length(onFloor.xz);
  float pool = exp(-r * r / 15000.);
  float lit = getShadowMask();
  float a = atan(onFloor.z, onFloor.x);

  // four circles, eight spokes between the inner two, 72 fine marks between the outer two
  float spoke = abs(fract(a / .7853982 + .5) - .5) * .7853982 * r;
  float drawing = max(max(line(r - 32., .13), line(r - 51., .13)), max(line(r - 71., .36), line(r - 68.6, .1)));
  drawing = max(drawing, line(spoke, .12) * step(32., r) * step(r, 51.));
  float mark = abs(fract(a / .0872665 + .5) - .5) * .0872665 * r;
  drawing = max(drawing, line(mark, .1) * step(66.6, r) * step(r, 68.6) * .7);

  float drawn = 1. - smoothstep(reach - 7., reach, r);
  float on = rings * drawing * mix(.35, 1., lit) * drawn * (1. + 5. * surge * exp(-pow((r - reach) / 16., 2.)));
  float disc = rings * smoothstep(72., 71.4, r) * .10 * drawn;
  float ripple = exp(-pow((r - wave) / (5. + wave * .05), 2.)) * surge * exp(-r / 190.);

  vec3 col = colour * 2.1 * pool * mix(.12, 1., lit);
  float alpha = pool * .92 * strength;
  col = mix(col, colour * 3.2 * mix(.3, 1., lit), disc);
  col += vec3(.62, .70, .80) * (on * .42 + ripple * .30);
  gl_FragColor = vec4(col, max(alpha, max(max(on * .55, ripple * .5), disc) * strength));
}
