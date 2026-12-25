//! before <opaque_fragment>
outgoingLight += vec3(.6, .72, .85) * exp(-(uShown * 175. - 2. - vAlong) * .35) * step(uShown, .999);
