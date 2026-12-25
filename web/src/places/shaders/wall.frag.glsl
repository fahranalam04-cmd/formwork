//! after <common>
varying vec2 vBoard;
uniform float uRun;
uniform float uPanel; // the size of a panel in centimetres; the bolt holes are six to a panel

//! after <color_fragment>
{
  vec2 b = vec2(vBoard.x, vBoard.y + uRun);
  float px = max(fwidth(b.x), fwidth(b.y));
  vec2 c = b / uPanel + vec2(.5, .18), panel = floor(c), toSeam = (.5 - abs(fract(c) - .5)) * uPanel;
  float tone = .80 + .34 * hash(mod(panel, vec2(64., 2.)));
  tone *= .90 + .20 * hills(vec2(b.x * .018, b.y * .5 + panel.x * 9.)) * clamp(1.6 - px * .5, 0., 1.)
    + .06 * hills(b * .03);
  diffuseColor.rgb *= tone;
  float seam = 1. - smoothstep(.35, .35 + px, min(toSeam.x, toSeam.y));
  float spacing = uPanel / 6.;
  vec2 toHole = (fract(b / spacing + .5) - .5) * spacing;
  float hole = 1. - smoothstep(.62, .62 + px, length(toHole));
  diffuseColor.rgb *= 1. - .86 * max(seam, hole * min(1., 1.1 / px));
}

//! before <opaque_fragment>
outgoingLight *= exp(-pow(length((vWorld.xy - vec2(0., 125.)) * vec2(1., .82)) / 330., 2.6));
