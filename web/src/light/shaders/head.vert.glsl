attribute vec2 look; // how bright, how large
uniform float pixels;
varying float bright;

void main() {
  vec4 seen = viewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * seen;
  gl_PointSize = max(look.y * pixels / -seen.z, 2.);
  bright = look.x;
}
