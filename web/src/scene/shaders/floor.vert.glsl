#include <common>
#include <shadowmap_pars_vertex>
varying vec3 onFloor;

void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  onFloor = position;
}
