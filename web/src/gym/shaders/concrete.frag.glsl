//! after <color_fragment>
{
  // the clouds and streaks of cast concrete
  vec2 q = vec2(vWorld.x + vWorld.z, vWorld.y);
  diffuseColor.rgb *= .80 + .26 * hills(q * .05) + .16 * hills(q * vec2(.35, .06)) + .06 * hills(q * 1.6);
}
