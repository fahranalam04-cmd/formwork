uniform vec3 colour;
varying float vDensity;

void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  gl_FragColor = vec4(colour, vDensity * exp(-d * d * 3.) * step(d, 1.));
}
