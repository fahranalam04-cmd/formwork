uniform mat4 textureMatrix;
varying vec4 onPicture;
varying vec3 onFloor;

void main() {
  onPicture = textureMatrix * vec4(position, 1.);
  onFloor = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
