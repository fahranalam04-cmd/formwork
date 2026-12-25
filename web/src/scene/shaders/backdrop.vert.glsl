void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  // always behind everything, however far back the camera stands
  gl_Position.z = gl_Position.w * .99999;
}
