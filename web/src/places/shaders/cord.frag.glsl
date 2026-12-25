uniform vec3 tint;
uniform float glow, isLight, far;
varying vec3 vNormalOut;
varying float vStrength;

void main() {
  float edge = isLight > .5 ? 0. : edgeOf();
  float up = .62 + .38 * vNormalOut.y;
  float fade = isLight > .5 ? 1. : exp(-pow(length(vWorld.xz) / far, 4.));
  gl_FragColor = vec4(tint * (glow * up + edge * 1.2), vStrength * fade);
}
