// Soft random hills between -1 and 1 (gradient noise): haze, and the grain of muscle fibres.
vec3 randomDirection(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return -1. + 2. * fract(sin(p) * 43758.5453);
}

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(
    mix(
      mix(dot(randomDirection(i), f),
          dot(randomDirection(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
      mix(dot(randomDirection(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)),
          dot(randomDirection(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x),
      u.y
    ),
    mix(
      mix(dot(randomDirection(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)),
          dot(randomDirection(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
      mix(dot(randomDirection(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)),
          dot(randomDirection(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x),
      u.y
    ),
    u.z
  );
}
