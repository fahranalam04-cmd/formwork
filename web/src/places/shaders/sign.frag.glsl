uniform sampler2D picture;
uniform float far;
varying vec2 vPicture;

void main() {
  edgeOf();
  float a = texture2D(picture, vPicture).a;
  gl_FragColor = vec4(vec3(.60, .68, .78), a * .9 * exp(-pow(length(vWorld.xz) / far, 2.6)));
}
