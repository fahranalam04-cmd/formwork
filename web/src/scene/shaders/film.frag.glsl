// The last thing done to every picture: darker corners, the light going out and coming back, and film grain.
uniform sampler2D tDiffuse;
uniform float time, corners, grain;
uniform vec2 size;
uniform vec3 dusk; // where on the page he is (x, y), and how much of the light is gone (z)
varying vec2 onPage;

float random(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031 + time * .37);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec3 c = texture2D(tDiffuse, onPage).rgb;
  float d = length((onPage - .5) * vec2(1., .8));
  c *= 1. - corners * smoothstep(.32, .86, d);
  if (dusk.z > 0.) {
    // the light falls away from the edges in, and comes back from him out
    float near = 1. - smoothstep(.04, .5, length((onPage - dusk.xy) * vec2(1., .62)));
    float k = 1. - clamp(dusk.z * 1.7 - .7 * near, 0., 1.);
    c *= k * k * (3. - 2. * k);
  }
  float speck = random(floor(onPage * size)) - .5;
  c += speck * grain * (.35 + .65 * (1. - dot(c, vec3(.33))));
  gl_FragColor = vec4(c, 1.);
}
