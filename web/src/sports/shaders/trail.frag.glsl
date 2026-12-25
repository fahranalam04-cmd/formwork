varying float bright;

void main() {
  gl_FragColor = vec4(vec3(.70, .82, 1.) * bright, 1.);
}
