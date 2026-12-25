// The ground of every place: what it is made of, the lines painted on it, and his shadow.
// The numbers are the ones of FLOORS in ground.ts.
const int BOARDS = 1, STRAW = 2, GRASS = 3, FIELD = 4, SMOOTH = 5, TRACK = 6, GYM = 7;

uniform int kind;
uniform vec3 colour, secondColour;
uniform float glow, markBrightness, far, uRun;
uniform vec2 middle, wall;
uniform vec4 landing; // where a ball landed, how large the ring is by now, and how bright
varying float vPaint; // -1: in the second colour, 0: the ground itself, 1: a line, above 1.5: a line of that strength
varying vec2 vGround;

// how much of a pattern can still be seen when one pixel covers `px` centimetres
float detail(float most, float px, float loss) {
  return clamp(most - px * loss, 0., 1.);
}

float boards(vec2 p, float px) {
  float row = floor(p.x / 5.7), along = p.y / 190. + hash(vec2(row, 3.)) * 7.;
  float t = .78 + .30 * hash(vec2(row, floor(along)));
  t *= mix(1., 1. - .5 * step(fract(p.x / 5.7), .05), detail(1.6, px, .7));
  return t * (.94 + .12 * hills(vec2(p.x * .9, p.y * .03)));
}

float straw(vec2 p, float px) {
  return .90 + .14 * hills(p * .025) + .10 * (hills(p * vec2(1.6, 1.6)) - .5) * detail(1.6, px, .5);
}

// mown in bands, one way and then the other
float grass(vec2 p, float px, float band) {
  float mown = smoothstep(-.12, .12, sin(p.y / band * 6.28318));
  return mix(.72, 1.18, mown)
    * (.84 + .32 * mix(.5, hills(p * vec2(.42, .30)), detail(1.8, px, .35)))
    * (.86 + .28 * hills(p * .012));
}

float earth(vec2 p, float px) {
  return .86 + .22 * hills(p * .013) + .16 * (hills(p * .5) - .5) * detail(1.6, px, .4);
}

float smoothFloor(vec2 p, float px) {
  return .93 + .14 * hills(p * .02) + .05 * (hills(p * .6) - .5) * detail(1.5, px, .4);
}

float track(vec2 p, float px) {
  vec2 q = vec2(p.x, p.y + uRun);
  return .82 + .36 * mix(.5, hash(floor(q * .55)), detail(1.6, px, .45)) * .6 + .10 * hills(q * .05);
}

// rubber tiles with grey flecks, and boards where the bar comes down
float gym(vec2 p, float px, float fromHim) {
  float t;
  if (vPaint < -.5) {
    float row = floor(p.x / 9.), along = p.y / 170. + hash(vec2(row, 5.)) * 7.;
    t = .80 + .26 * hash(vec2(row, floor(along)));
    t *= 1. - .45 * step(fract(p.x / 9.), .045) * detail(1.6, px, .7);
    t *= .92 + .16 * hills(vec2(p.x * .8, p.y * .03));
  } else {
    vec2 toSeam = abs(fract(p / 100. + .5) - .5) * 100.;
    t = .90 + .16 * hills(p * .02) + (step(.965, hash(floor(p * 1.6))) * 1.5 - .05) * detail(1.7, px, .9);
    t *= 1. - .42 * (1. - smoothstep(.35, .35 + px, min(toSeam.x, toSeam.y)));
  }
  // a pool of light round him, and a little more at the foot of the walls
  vec2 toWall = wall - abs(vWorld.xz);
  float foot = exp(-max(0., min(toWall.x, toWall.y)) / 120.);
  return t * mix(.34, 1.12, exp(-pow(fromHim / 330., 2.))) + .55 * foot * foot * step(wall.x, 1e5);
}

void main() {
  float edge = edgeOf(), fromHim = length(vWorld.xz), away = smoothstep(60., 170., fromHim);
  float soft = smoothstep(0., 40. + fromHim * .25, -log(max(edge, 1e-5)) * (10. + fromHim * .03));
  soft = mix(1., soft, away);
  edge *= 1. - .92 * away;
  vec2 p = vGround;
  float light = mix(.42, 1., getShadowMask());
  float fade = exp(-pow(length(p - middle) / far, 2.6));
  float px = fwidth(p.x) + fwidth(p.y);
  bool isSecond = vPaint < -.5;

  if (kind == FIELD) p.y += uRun;
  float t = 1.;
  if (kind == STRAW && isSecond) t = straw(p, px);
  else if (kind == BOARDS || kind == STRAW) t = boards(p, px);
  else if (kind == GRASS || kind == FIELD) t = isSecond ? earth(p, px) : grass(p, px, kind == FIELD ? 914.4 : 549.);
  else if (kind == SMOOTH) t = smoothFloor(p, px);
  else if (kind == TRACK) t = track(p, px);
  else if (kind == GYM) t = gym(p, px, fromHim);

  vec3 c = (isSecond ? secondColour : colour) * t * light * glow;
  float a = fade, ring = 0.;
  if (landing.w > 0.) {
    ring = exp(-pow((length(p - landing.xy) - landing.z) / (1.6 + landing.z * .10), 2.)) * landing.w;
  }
  bool isLine = vPaint > .5;
  if (isLine) {
    float strength = vPaint > 1.5 ? vPaint - 1.5 : 1.;
    c = vec3(.60, .68, .78) * markBrightness * strength * mix(.45, 1., light);
    a = fade * .95;
  }
  c += vec3(.55, .70, .88) * (ring * .9 + edge * .55 * (isLine ? 1.6 : .35));
  gl_FragColor = vec4(c, a * soft);
}
