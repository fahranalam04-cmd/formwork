// No lamp shines on what stands along a wall. Its light is painted in: from the line above it, and a little from the
// room.
varying vec3 vNormal2, vColour, vWall;

void main() {
  float edge = edgeOf();
  vec3 n = normalize(gl_FrontFacing ? vNormal2 : -vNormal2), v = normalize(cameraPosition - vWorld);
  float up = .5 + .5 * n.y, face = max(0., dot(n, normalize(v + vec3(0., 1.4, 0.))));
  float light = lightAt(vWall.y + 40.) * lightAlong(vWall.x);
  float shine = pow(face, 18.);
  vec3 col = (vColour * (.20 + .95 * up * up + .35 * face) + vec3(.045, .052, .062) * shine) * light * 1.7 * power;
  col += vec3(.55, .70, .88) * edge * .30;
  gl_FragColor = vec4(col, 1.);
}
