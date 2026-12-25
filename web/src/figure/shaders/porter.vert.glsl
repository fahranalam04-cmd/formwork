attribute vec4 aN;
attribute vec2 aA;

void main() {
  // every value has to be used, or the graphics driver would leave it behind
  gl_Position = vec4(position * 1e-6 + aN.xyz * 1e-9 + vec3(aA * 1e-9, 0.), 1.);
}
