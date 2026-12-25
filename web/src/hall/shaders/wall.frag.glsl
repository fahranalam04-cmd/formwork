uniform float uRun;
uniform vec3 lowColour;
varying vec2 vWall;

void main() {
  float edge = edgeOf();
  vec2 p = vWall + vec2(uRun, 0.);
  // how many centimetres one pixel covers: lines never get thinner than that, fine grain goes away in time
  float px = length(vec2(dFdx(p.x), dFdy(p.x))) + length(vec2(dFdx(p.y), dFdy(p.y)));
  float fine = clamp(1.7 - px * .9, 0., 1.);

  // concrete, cast in panels of 180 by 90, with a row of holes from the formwork
  vec2 panel = vec2(180., 90.), id = floor(p / panel), q = mod(p, panel), j = min(q, panel - q);
  float seam = 1. - smoothstep(.45, .45 + px, min(j.x, j.y));
  float lip = 1. - smoothstep(.45, 1.6 + px, abs(q.y - panel.y + 1.6));
  vec2 h = vec2(mod(p.x, 90.) - 45., mod(p.y, 45.) - 22.5);
  float d = length(h);
  float hole = 1. - smoothstep(1.8, 1.8 + px, d);
  float rim = (1. - smoothstep(.3, .3 + px, abs(d - 2.3))) * step(h.y, 0.);
  float tone = .86 + .22 * hash(id + 7.) + .22 * (hills(p * .021) - .5) + .12 * (hills(p * vec2(.09, .028)) - .5)
    + .08 * (hills(p * .9) - .5) * fine;
  tone *= 1. - .62 * seam * min(1., .9 / max(px, .9) + .25);
  tone *= 1. - .75 * hole;
  tone += .10 * rim * fine + .05 * lip * fine;

  // the lower part is painted
  float light = lightAt(p.y) * lightAlong(vWall.x);
  float foot = .55 + .45 * smoothstep(0., 46., p.y);
  float low = 1. - smoothstep(89.4 - px, 89.4 + px, p.y);
  vec3 paint = mix(vec3(.100, .113, .134), lowColour * 1.7, low);
  vec3 col = paint * mix(tone, mix(1., tone, .55), low) * light * foot * power;

  // the line of light itself, and its glow
  float line = 1. - smoothstep(1.3, 1.3 + px, abs(p.y - LINE_HEIGHT));
  float halo = exp(-abs(p.y - LINE_HEIGHT) / 7.);
  col += vec3(.70, .82, 1.) * (line * .52 + halo * .045) * power * lightAlong(vWall.x);

  col *= 1. - smoothstep(WALL_TOP - 90., WALL_TOP, p.y);
  col += vec3(.55, .70, .88) * edge * .30;
  gl_FragColor = vec4(col, 1.);
}
