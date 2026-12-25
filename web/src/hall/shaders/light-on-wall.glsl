uniform float power, wide;

// How much of the light line reaches a height: strongest just under it, then down the wall to a dim foot.
float lightAt(float y) {
  float below = LINE_HEIGHT - y;
  return below > 0. ? .17 + .83 * exp(-below / 132.) : .62 * exp(below / 34.);
}

// and to the sides of the middle of a wall
float lightAlong(float x) {
  return exp(-pow(abs(x) / wide, 3.));
}
