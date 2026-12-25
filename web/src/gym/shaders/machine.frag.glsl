//! after <common>
varying vec3 vSurface;

//! after <roughnessmap_fragment>
roughnessFactor *= vSurface.x;

//! after <metalnessmap_fragment>
metalnessFactor *= vSurface.y;

//! after <lights_physical_fragment>
material.clearcoat *= vSurface.z;
