// A place is drawn outward from his feet in small triangles, with a bright edge where it is still arriving.
uniform float uReach;
varying vec3 vWorld;

// a random number from 0 to 1 for the triangle this pixel is in
float shard() {
  vec2 p = (vWorld.xz + vWorld.y * vec2(.5, .87)) / 30.;
  vec2 s = p + (p.x + p.y) * .366, i = floor(s), f = fract(s);
  return fract(sin(dot(i + step(f.x, f.y) * .5, vec2(127.1, 311.7))) * 43758.5453);
}

// leaves out what has not arrived yet; gives how much this pixel belongs to the bright edge
float edgeOf() {
  float r = length(vWorld.xz) + vWorld.y * .3;
  float q = uReach - r - shard() * (18. + r * .10);
  if (q < 0.) discard;
  return exp(-q / (10. + r * .03));
}
