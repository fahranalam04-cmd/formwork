//! after <common>
attribute vec3 surface; // roughness, metalness, clear coat
varying vec3 vSurface;

//! after <begin_vertex>
vSurface = surface;
