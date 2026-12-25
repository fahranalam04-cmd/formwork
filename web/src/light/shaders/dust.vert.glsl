// Dust hanging in the light. The specks drift through a box that travels with the camera: a speck that leaves on
// one side comes back in on the other, where it is too faint to be seen.
uniform float time, pixels, focus, side;
uniform vec3 centre;
varying float bright;

void main() {
  vec3 seed = position, box = vec3(330., 240., 300.);
  vec3 p = seed * box + vec3(
    sin(time * .11 + seed.y * 40.) * 6., time * (.7 + seed.x * 1.1), cos(time * .09 + seed.x * 37.) * 6.
  );
  vec3 inBox = mod(p - centre + box * .5, box) - box * .5;
  vec4 seen = viewMatrix * vec4(inBox + centre, 1.);
  gl_Position = projectionMatrix * seen;

  // softer and larger the further it is from what the camera looks at
  float blur = clamp(abs(-seen.z - focus) / 150., 0., 1.);
  float size = (.3 + .34 * seed.z + 1.4 * blur * blur) * pixels / -seen.z;
  gl_PointSize = max(size, 1.8);

  // brightest in the beam of the main lamp
  vec3 v = seen.xyz - (viewMatrix * vec4(centre, 1.)).xyz, lamp = normalize(vec3(-.55, .54, .62));
  vec3 fromBeam = v - lamp * dot(v, lamp);
  float beam = exp(-dot(fromBeam, fromBeam) / 5200.);
  vec3 edge = smoothstep(vec3(1.), vec3(.7), abs(inBox) / (box * .5));
  float x = gl_Position.x / gl_Position.w;
  bright = (.16 + .84 * beam) * edge.x * edge.y * edge.z * mix(1., .2, blur) * (.35 + .65 * seed.z)
    * (.75 + .25 * sin(time * .7 + seed.x * 60.))
    * mix(1., .22, side * smoothstep(-.05, .25, x)); // hardly any where the words are
}
