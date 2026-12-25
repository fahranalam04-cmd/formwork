//! after <common>
attribute vec4 aN1, aN2;       // which way the surface faces in the two poses either side of now
attribute vec2 aShade, aShade2; // how deep in shadow a point lies: how open it is, and how deep its groove
attribute vec4 aFibre;         // where on the muscle's fibres a point lies, and how much of it is tendon or cloth
attribute float aKind, aRun;   // which part it belongs to; how far along the muscle it is, 0 to 1
uniform float uShadeBetween;
uniform float uChosen[PART_SLOTS]; // three for every part (his right, middle, left): 1 chosen, below 0 helping
varying float vRun;
varying vec2 vShade;
varying vec4 vFibre;
varying float vChosen;
varying vec3 vStanding; // where the point is when he stands still
flat varying float vKind;
varying float vLanding; // light on a plate that has just landed
#ifdef PLATES
attribute vec3 aEdge, aMark; // distance to each side of the plate, and which sides carry a line
varying vec3 vEdge;
flat varying vec3 vMark;
#endif

//! after <beginnormal_vertex>
if (uMoving > .5) objectNormal = normalize(mix(aN1.xyz, aN2.xyz, uBetween) + 1e-5);
vLanding = 0.;
if (uBuild < 90.) {
  objectNormal = turned(objectNormal, stillAway() * (1. + .10 * sin((uTime * .55 + aP3.y) * .8)));
  if (aP3.x > 0.) vLanding = uBuild >= aP3.x ? exp((aP3.x - uBuild) * 4.2) : .30;
}

//! after <begin_vertex>
transformed = posed(position);
#ifdef PLATES
vEdge = aEdge;
vMark = aMark;
#endif
vRun = aRun;
vShade = mix(aShade, aShade2, uShadeBetween);
vFibre = aFibre;
vKind = floor(aKind / 3. + .001);
vChosen = uChosen[int(aKind + .5)];
vStanding = position;
transformed += objectNormal * .32 * smoothstep(0., 1., abs(vChosen)); // a lit muscle swells a little
