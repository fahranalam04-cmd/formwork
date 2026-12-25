// Not a picture but a number: which part of him this pixel belongs to.
flat varying float kind;

void main() {
  gl_FragColor = vec4((floor(kind + .5) + 1.) / 255., 0., 0., 1.);
}
