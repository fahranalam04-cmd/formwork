varying float bright;

void main() {
  gl_FragColor = vec4(vec3(1.) * spot() * bright, 1.);
}
