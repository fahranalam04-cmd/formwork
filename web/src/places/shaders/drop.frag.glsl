varying vec3 vFacing;

void main() {
  float k = clamp(dot(normalize(vFacing), normalize(vec3(-.35, .86, -.2))) * .6 + .5, 0., 1.);
  gl_FragColor = vec4(mix(vec3(.20, .33, .43), vec3(.78, .93, 1.), k * k), .45 + .5 * k);
}
