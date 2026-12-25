// Where each point of the body is right now. The same lines are used for him, for his shadow and for the dark
// inside of him, so the three never come apart.
//
// Moving: aP0 to aP3 are four saved poses in a row, and uBetween says how far he is between the middle two.
// Arriving (the way in): the same four slots carry something else for every plate:
//   aP0 its middle, aP1 how far away it starts, aP2 how it is turned, aP3.x when it lands, aP3.y a random number
attribute vec3 aP0, aP1, aP2, aP3;
uniform float uMoving;  // 1 while he moves, 0 standing still
uniform float uBetween;
uniform float uBuild;   // seconds into the way in; 99 = he is whole
uniform float uTime;

// how far a plate still is from its place: 1 far away, 0 landed
float stillAway() {
  if (uBuild > 90. || aP3.x < 0.) return 0.;
  float s = clamp((uBuild - aP3.x) / .95 + 1., 0., 1.);
  return 1. + .34 * s - 1.34 * s * s * s * s;
}

// v turned around the axis aP2, by its length in radians
vec3 turned(vec3 v, float amount) {
  float angle = length(aP2) * amount;
  if (angle < 1e-4) return v;
  vec3 axis = normalize(aP2);
  return v * cos(angle) + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1. - cos(angle));
}

vec3 posed(vec3 p) {
  vec3 now = p;
  if (uBuild < 90.) {
    float away = stillAway();
    if (away > 0.) {
      float drift = uTime * .55 + aP3.y;
      vec3 drifting = vec3(sin(drift), cos(drift * .9), sin(drift * .7 + 1.)) * 1.5;
      now = aP0 + turned(p - aP0, away * (1. + .10 * sin(drift * .8))) + (aP1 + drifting) * away;
    }
  } else if (uMoving > .5) {
    // a curve through all four poses: he never stops or turns a corner at a saved one
    float t = uBetween;
    now = .5 * (2. * aP1 + (aP2 - aP0) * t + (2. * aP0 - 5. * aP1 + 4. * aP2 - aP3) * t * t
      + (3. * aP1 - aP0 - 3. * aP2 + aP3) * t * t * t);
  }
  return now;
}
