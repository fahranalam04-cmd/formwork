attribute vec2 look; // how dense, how large
uniform float pixel;
varying float vDensity;

void main() {
  vec4 seen = viewMatrix * modelMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * seen;
  float size = look.y / (-seen.z * pixel);
  gl_PointSize = max(1.5, size);
  vDensity = look.x * min(1., size / 1.5);
}
