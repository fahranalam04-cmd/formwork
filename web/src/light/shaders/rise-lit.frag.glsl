//! before <opaque_fragment>
{
  // it comes out of black, with a thin line of light where it is growing
  float up = smoothstep(0., 20., uRise - vHeight);
  vec3 skywards = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
  outgoingLight = outgoingLight * up + vec3(.60, .70, .80) * exp(-(uRise - vHeight) * .42) * .42
    * smoothstep(.0, .55, 1. - abs(dot(normalize(normal), skywards)));
  diffuseColor.a *= max(up, .02);
}
