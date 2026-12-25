attribute vec3 aColour;
varying vec3 vWorld, vNormal2, vColour, vWall;

void main() {
  vWall = position;
  vColour = aColour;
  vNormal2 = normalize(mat3(modelMatrix) * normal);
  vWorld = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
