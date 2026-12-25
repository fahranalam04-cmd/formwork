// A cord is a round thread between two points, never thinner than the screen can show: it goes fainter instead.
attribute vec3 from, to;
attribute float strength;
uniform float radius, pixel;
varying vec3 vWorld, vNormalOut;
varying float vStrength;

void main() {
  vec3 a = (modelMatrix * vec4(from, 1.)).xyz, b = (modelMatrix * vec4(to, 1.)).xyz, y = b - a;
  float l = length(y);
  y = l > 1e-4 ? y / l : vec3(0., 1., 0.);
  vec3 x = normalize(cross(y, abs(y.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), z = cross(x, y);
  vec3 centre = mix(a, b, position.y + .5);
  float shown = max(radius, pixel * distance(cameraPosition, centre));
  vStrength = min(1., radius / shown) * strength * step(1e-4, l);
  vNormalOut = x * position.x + z * position.z;
  vWorld = centre;
  gl_Position = projectionMatrix * viewMatrix * vec4(centre + vNormalOut * shown, 1.);
}
