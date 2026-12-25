uniform float strength;
varying float bright;

void main() {
  gl_FragColor = vec4(vec3(.86, .92, 1.) * spot() * bright * strength, 1.);
}
