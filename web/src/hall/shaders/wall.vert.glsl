varying vec3 vWorld;
varying vec2 vWall;

void main() {
  vWall = position.xy;
  vWorld = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
