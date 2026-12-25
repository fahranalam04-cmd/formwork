// His reflection in the polished floor: thirteen looks at the upside-down picture, spread out a little more
// the further away it is, so it is soft like brushed metal.
uniform sampler2D tDiffuse;
uniform float strength;
varying vec4 onPicture;
varying vec3 onFloor;

void main() {
  vec2 p = onPicture.xy / onPicture.w;
  float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
  float r = length(onFloor.xz);
  float blur = .0012 + .00009 * r;
  vec3 c = vec3(0.);
  for (int i = 0; i < 13; i++) {
    float a = float(i) * 2.39996 + turn, q = sqrt(float(i) / 12.);
    vec2 offset = vec2(cos(a), sin(a) * 1.8) * q * blur * 3.;
    c += min(texture2D(tDiffuse, p + offset).rgb, vec3(.42));
  }
  c /= 13.;
  gl_FragColor = vec4(c * strength * .30 * exp(-r * r / 9000.), 1.);
}
