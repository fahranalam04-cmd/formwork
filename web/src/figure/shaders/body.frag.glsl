//! after <common>
uniform vec3 uBody, uSkin, uBone, uTendon, uLit, uHelp, uWrong;
uniform float uFade;   // how far the rest of him steps back while something is chosen
uniform float uGlow;   // light given off by the chosen muscle
uniform float uSweep;  // 1: the light slides along the muscle, 0: it comes up all at once
uniform float uEffort; // how hard he is pulling right now
uniform float uGone;   // how much of him has dissolved (only the second man does)
uniform float uCalm;   // 1 in a lift or sport: what is not trained never outshines what is
uniform float uSport;  // 1 in a sport: the working muscle is clean white
varying float vRun;
varying vec2 vShade;
varying vec4 vFibre;
varying float vChosen;
varying vec3 vStanding;
flat varying float vKind;
varying float vLanding;
#ifdef PLATES
varying vec3 vEdge;
flat varying vec3 vMark;
#endif

// the grain of muscle fibres in three sizes; each one fades out before it is too fine for the screen
float strands(vec3 q) {
  float w = length(fwidth(q.xy));
  float coarse = noise(vec3(q.xy * 2.1, q.z * .10)) * (1. - smoothstep(.16, .5, w));
  float middle = noise(vec3(q.xy * 5.2, q.z * .16) + 7.) * (1. - smoothstep(.07, .2, w));
  float fine = noise(vec3(q.xy * 12., q.z * .3) + 3.) * (1. - smoothstep(.03, .085, w));
  return coarse * .62 + middle * .34 + fine * .18;
}

//! instead of <color_fragment>
float gone = 0.;
if (uGone > 0.) {
  // he comes apart in small cells, each at a moment of its own, and they burn bright just before they go
  vec3 cell = floor(vStanding / 6.5 + .35 * sin(vStanding.yzx * .31));
  float at = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5453) * .86;
  if (at < uGone) discard;
  gone = exp((uGone - at) * 16.);
}

// the numbers are places in the list PARTS (src/data/muscles.ts)
float isBone = max(step(21.5, vKind) * step(vKind, 22.5), step(28.5, vKind));
float isSkin = max(step(22.5, vKind) * step(vKind, 23.5), step(25.5, vKind) * step(vKind, 28.5));
float flesh = 1. - max(isBone, isSkin);
float grain = flesh > .5 ? strands(vFibre.xyz) : 0.;
float tendon = flesh * smoothstep(.15, 1., vFibre.w + grain * .5);
float seam = 0., cloth = 0.;
vec2 slope = vec2(0.);
#ifdef PLATES
cloth = vFibre.w;
tendon = 0.;
isSkin = 0.;
isBone = 0.;
{
  // thin light along the edges of the plates, worked out exactly for every pixel: no stair-steps
  vec3 pixel = max(fwidth(vEdge), vec3(1e-4));
  vec3 wide = max(mix(vec3(.035), vec3(.06), step(.6, vMark)), pixel * .45);
  vec3 lines = (1. - smoothstep(wide * .6, wide * .6 + pixel, vEdge)) * vMark
    * min(vec3(1.), mix(vec3(.045), vec3(.085), step(.6, vMark)) * 2.6 / pixel);
  seam = max(lines.x, max(lines.y, lines.z));

  // and the plate bends down a little towards its nearest edge
  vec3 ex = dFdx(vEdge), ey = dFdy(vEdge);
  int i = vEdge.x < vEdge.y ? (vEdge.x < vEdge.z ? 0 : 2) : (vEdge.y < vEdge.z ? 1 : 2);
  vec2 dd = vec2(ex[i], ey[i]);
  float t = clamp(vEdge[i] / .42, 0., 1.);
  slope = dd * 6. * t * (1. - t) / .42 * (1. - smoothstep(.12, .40, abs(dd.x) + abs(dd.y)));
}
#endif

vec3 base = mix(mix(uBody, uBone, isBone), mix(uSkin, uBody, vFibre.w), isSkin);
base = mix(base, uTendon, tendon * .75);
base *= 1. + grain * .36 * flesh;
#ifdef PLATES
base *= 1. + grain * .55;
#endif
base = mix(base, uSkin * (1. + grain * .4), cloth);

// chosen: the light slides along the muscle's fibres, with a brighter edge in front
float whole = clamp(vChosen, 0., 1.);
float on = mix(smoothstep(.02, .98, whole), smoothstep(vRun, vRun + .42, whole * 1.42), uSweep);
float front = uSweep * on * (1. - on) * 4. * smoothstep(0., .08, whole) * (1. - smoothstep(.9, 1., whole));
float wrong = clamp(vChosen - 1., 0., 1.);
float helping = clamp(-vChosen, 0., 1.);
vec3 lit = mix(mix(uLit, vec3(.80, .84, .90), uSport), uWrong, wrong);
lit = mix(lit, lit * 1.05, tendon);
lit *= (1. + grain * .30) * mix(.40, 1., uEffort);
base *= mix(1., .42, uFade * (1. - max(on, helping)));
base = mix(base, uHelp * (1. + grain * .4), helping);
base = mix(base, lit, on);

float groove = mix(.30, 1., smoothstep(.18, .86, vShade.y));
float open = mix(.10, 1., smoothstep(.10, .78, vShade.x));
diffuseColor.rgb = base * groove * mix(1., open, .8);

//! after <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor + mix(0., .10, isSkin) - tendon * .12 + grain * .10 + on * .06 + cloth * .28, .12, 1.
);

//! after <normal_fragment_maps>
{
  // the grain and the bent plates as if they were really there: the surface leans with them
  vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition);
  float hx = dFdx(grain), hy = dFdy(grain);
  #ifdef PLATES
  hx = slope.x * 1.6;
  hy = slope.y * 1.6;
  #endif
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  vec3 gradient = sign(det) * (hx * r1 + hy * r2);
  vec3 bent = abs(det) * normal + gradient * .105;
  float size = length(bent);
  if (size > 1e-9) normal = bent / size;
}

//! after <emissivemap_fragment>
totalEmissiveRadiance += (lit * (on * uGlow * (1. - wrong * .6) * mix(.5, 1., uEffort) + front * .75)
  + uHelp * helping * uGlow * .7) * mix(.35, 1., groove) * (1. + grain * .5);
totalEmissiveRadiance += vec3(.62, .74, .88) * seam * .15 * mix(1., .35, max(on, helping))
  * (1. - cloth * .55) * mix(1., .55, uFade);
totalEmissiveRadiance += vec3(.70, .80, .92) * (vLanding * (seam * 2.6 + .05) + gone * .30);

//! instead of <aomap_fragment>
float ambient = open * groove;
reflectedLight.indirectDiffuse *= ambient;
reflectedLight.indirectSpecular *= ambient * ambient;
reflectedLight.directSpecular *= mix(.25, 1., groove);
// the shorts are cloth: no shine, so they are the same dark from every side
float dull = cloth * (1. - max(on, helping));
reflectedLight.directSpecular *= 1. - .80 * dull;
reflectedLight.indirectSpecular *= 1. - .25 * dull;
{
  float dl = dot(reflectedLight.directDiffuse, vec3(.33));
  reflectedLight.directDiffuse *= mix(1., .070 / (.070 + dl), dull);
}
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect *= 1. - .92 * dull;
clearcoatSpecularIndirect *= 1. - .6 * dull;
clearcoatSpecularIndirect *= ambient * ambient;
clearcoatSpecularDirect *= mix(.25, 1., groove);
#endif

//! before <opaque_fragment>
{
  // in a lift, a plate that is not being trained never outshines the one that is
  float bright = dot(outgoingLight, vec3(.2126, .7152, .0722));
  float knee = mix(.10, .08, uSport);
  float held = bright <= knee ? bright : knee + (bright - knee) / (1. + (bright - knee) / (knee * 1.1));
  outgoingLight *= mix(1., held / max(bright, 1e-4), uCalm * (1. - max(on, helping * .7)));
  // and the one that is never burns out to plain white
  float top = mix(.4, .72, uSport);
  float soft = bright <= top ? bright : top + (bright - top) / (1. + (bright - top) / .5);
  outgoingLight *= mix(1., soft / max(bright, 1e-4), uCalm * on);
}
