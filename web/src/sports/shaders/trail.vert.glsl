attribute float strength;
varying float bright;

void main() {
  bright = strength;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
