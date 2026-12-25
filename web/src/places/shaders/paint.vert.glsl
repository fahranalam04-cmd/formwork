//! after <common>
varying vec3 vWorld;

//! after <project_vertex>
{
  vec4 place = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  place = instanceMatrix * place;
  #endif
  vWorld = (modelMatrix * place).xyz;
}
