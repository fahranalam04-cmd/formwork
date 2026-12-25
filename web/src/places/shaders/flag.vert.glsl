//! after <common>
uniform float uTime;

//! after <begin_vertex>
// it waves more the further it is from the pole, and hangs down a little
float fromPole = position.x / 56.;
transformed.z += sin(position.x * .12 - uTime * 5.) * 5. * fromPole;
transformed.y += sin(position.x * .08 - uTime * 3.6) * 2. * fromPole - fromPole * fromPole * 4.;
