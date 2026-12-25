varying float bright;

void main() {
  gl_FragColor = vec4(vec3(.82, .9, 1.) * spot() * bright * .42, 1.);
}
