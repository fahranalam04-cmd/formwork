// The pool seen from above and from the side: small waves, his wake, rings where a hand or foot goes in, and foam.
uniform float uRun, uTime, uFar;
// 1 when he swims, 0 before the place is there
uniform float uSwims;
// where hands and feet went in: x, z, seconds ago, how strong
uniform vec4 uSplash[4];

float height(vec2 p) {
  vec2 q = vec2(p.x, p.y + uRun);
  float h = hills(q * .021 + uTime * vec2(.22, .10)) * 5.2
    + hills(q * .052 - uTime * vec2(.18, .26)) * 2.6
    + hills(q * .13 + uTime * vec2(.5, -.3)) * .95;
  // his wake: it opens behind him
  float wake = exp(-pow(p.x / (34. + max(0., -p.y) * .22), 2.))
    * smoothstep(150., 40., p.y) * exp(min(0., p.y) * .0032) * uSwims;
  h += wake * (hills(q * .085 + uTime * .9) * 5. + hills(q * .2 - uTime * 1.3) * 2.2);
  // rings round his hands
  for (int i = 0; i < 2; i++) {
    float r = length(p - uSplash[i].xy), age = uSplash[i].z;
    h += sin((r - age * 95.) * .24) * exp(-pow((r - age * 95.) / (9. + age * 26.), 2.)) * uSplash[i].w * 3.;
  }
  return h;
}

// the walls of the bubbles: where foam thins out, holes open in it and the walls stay longest
float lace(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float nearest = 9., second = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), o = vec2(hash(i + g), hash(i + g + 37.7));
    float d = length(g + o - f);
    if (d < nearest) {
      second = nearest;
      nearest = d;
    } else {
      second = min(second, d);
    }
  }
  return 1. - smoothstep(.0, .46, second - nearest);
}

float foamAt(vec2 p) {
  vec2 q = vec2(p.x, p.y + uRun);
  float air = .62 * exp(-pow(p.x / (24. + max(0., -p.y) * .13), 2.))
    * smoothstep(70., -120., p.y) * exp(min(0., p.y + 110.) * .0062) * uSwims;
  for (int i = 0; i < 4; i++) {
    float age = uSplash[i].z, size = 9. + 58. * (1. - exp(-age * 2.4));
    float ragged = .55 + .62 * hills(q * .085 + float(i) * 7.) + .38 * hills(q * .24);
    float r = length(p - uSplash[i].xy) / size * ragged;
    air += uSplash[i].w * (1.1 * exp(-r * r * 1.5) * exp(-age * 1.25)
      + .55 * exp(-pow((r - 1.) * 3.2, 2.)) * exp(-age * 2.4));
  }
  if (air <= .03) return 0.;
  vec2 u = q * vec2(1., .72);
  vec2 w = vec2(hills(u * .05 + uTime * .13), hills(u * .05 + 9. - uTime * .11)) * 2.6
    + vec2(hills(u * .16 - uTime * .2), hills(u * .16 + 5. + uTime * .17)) * .9;
  float rough = hills(u * .055 + w * .5) * .5 + hills(u * .15 - uTime * .15) * .32
    + hills(u * .42 + uTime * .3) * .18;
  float thick = air * (.22 + 1.65 * rough);
  float holes = .24 * (1. - lace(u * .12 + w)) + .20 * (1. - lace(u * .30 + w * 1.4 + 4.));
  float foam = smoothstep(.20, .86, thick - holes) * min(1., .22 + thick * 1.1);
  // less of it over his body, or you would not see him
  float overHim = exp(-pow(p.x / 42., 2.)) * exp(-pow((p.y + 20.) / 104., 2.)) * uSwims;
  return foam * (1. - .75 * overHim);
}

void main() {
  float edge = edgeOf();
  vec2 p = vWorld.xz;
  float away = distance(cameraPosition, vWorld), s = max(.9, away * .0032);
  float slopeX = height(p + vec2(s, 0.)) - height(p - vec2(s, 0.));
  float slopeZ = height(p + vec2(0., s)) - height(p - vec2(0., s));
  vec2 slope = vec2(slopeX, slopeZ) / (2. * s) * exp(-away * .0006);
  vec3 N = normalize(vec3(-slope.x, 1., -slope.y)), V = normalize(cameraPosition - vWorld), R = reflect(-V, N);
  float mirror = .03 + .97 * pow(1. - max(0., dot(N, V)), 4.2);
  float lamp = pow(max(0., dot(R, normalize(vec3(-.35, .86, -.36)))), 90.)
    + .22 * pow(max(0., dot(R, normalize(vec3(.55, .62, .55)))), 26.);
  vec3 deep = vec3(.010, .052, .078), sky = vec3(.085, .135, .190) * (.5 + .9 * max(0., R.y));
  float tilt = clamp(length(slope) * 2.6, 0., 1.);
  vec3 c = mix(deep, sky, mirror) * (.82 + .5 * tilt) + vec3(.72, .86, 1.) * lamp * .85;
  float foam = foamAt(p);
  c += vec3(.46, .60, .72) * foam * .62;
  // clear over him, so that his strokes below the water are seen
  float overHim = exp(-pow(p.x / 42., 2.)) * exp(-pow((p.y + 20.) / 104., 2.)) * uSwims;
  float fade = exp(-pow(length(p) / uFar, 2.6));
  float alpha = clamp(.60 + .34 * mirror + .12 * tilt + foam * .5 + lamp * .5, 0., 1.);
  gl_FragColor = vec4(c + vec3(.55, .70, .88) * edge * .8, alpha * (1. - .66 * overHim) * fade);
}
