// The dark room behind him: a soft pool of light with slow haze in it. noise.glsl goes in front of this.
uniform vec3 darkColour, lightColour;
uniform float uTime, haze;
uniform vec2 centre, resolution;

void main() {
  vec2 p = gl_FragCoord.xy / resolution;
  vec2 q = (p - centre) * vec2(resolution.x / resolution.y, 1.);
  float d = length(q * vec2(1., .8));
  float n = noise(vec3(q * 2.2, uTime * .03)) * .5 + noise(vec3(q * 5., uTime * .05 + 4.)) * .25;
  float glow = exp(-d * d * 3.6) * (1. + n * .55 * haze);
  gl_FragColor = vec4(mix(darkColour, lightColour, clamp(glow * 1.25, 0., 1.)), 1.);
}
