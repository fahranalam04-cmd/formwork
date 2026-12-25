varying vec2 onPage;

void main() {
  onPage = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
