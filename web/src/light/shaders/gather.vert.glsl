attribute vec3 offset;
attribute float late, end; // when it comes in, and which end of its little streak this is
uniform float gathered, rise, pixels;
varying float bright;

float smoothest(float t) {
  t = clamp(t, 0., 1.);
  return t * t * t * (t * (t * 6. - 15.) + 10.);
}

void main() {
  float t = clamp(gathered * 1.6 - late * .6, 0., 1.);
  vec3 p = position + offset * (1. - smoothest(t - end * .05));
  vec4 seen = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * seen;
  gl_PointSize = clamp(.4 * pixels / -seen.z, 1.4, 3.2);
  // it goes out where the solid machine has risen past it
  bright = smoothstep(.05, .6, t) * (1. - smoothstep(0., 26., rise - position.y));
}
