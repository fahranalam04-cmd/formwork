//! after <common>
varying float vHeight;

//! before <project_vertex>
{
  vec4 place = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  place = instanceMatrix * place;
  #endif
  vHeight = (modelMatrix * place).y;
}
