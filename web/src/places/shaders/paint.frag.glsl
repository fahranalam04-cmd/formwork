//! after <clipping_planes_fragment>
float edge = edgeOf();

//! before <opaque_fragment>
outgoingLight += vec3(.55, .70, .88) * edge;
