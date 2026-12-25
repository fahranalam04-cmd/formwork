// how bright a round, soft spot is at this pixel
float spot() {
  float d = length(gl_PointCoord - .5) * 2.;
  return exp(-d * d * 3.4) * smoothstep(1., .7, d);
}
