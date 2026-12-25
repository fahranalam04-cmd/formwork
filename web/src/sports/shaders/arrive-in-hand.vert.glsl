//! after <common>
varying float vAlong;

//! before <project_vertex>
{
  vec4 place = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  place = instanceMatrix * place;
  #endif
  vAlong = place.y;
}
