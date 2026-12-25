#include <common>
#include <shadowmap_pars_vertex>
attribute float paint;
varying float vPaint;
varying vec3 vWorld;
varying vec2 vGround;

void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vPaint = paint;
  vGround = position.xz;
  vWorld = worldPosition.xyz;
}
