attribute float aKind;
flat varying float kind;

void main() {
  kind = aKind;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
