varying float bright;

void main() {
  gl_FragColor = vec4(vec3(.82, .9, 1.) * bright * .09, 1.);
}
