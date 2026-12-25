attribute float look;
varying float bright;

void main() {
  bright = look;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
