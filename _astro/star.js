// The reference field ranges from cool blue through pale starlight to amber.
export const starAppearance = `
vec3 starColor(float tone){
  vec3 cool=mix(vec3(.14,.35,.77),vec3(.32,.69,1.),smoothstep(0.,.4,tone));
  vec3 warm=mix(vec3(1.,.89,.67),vec3(1.,.54,.09),smoothstep(.59,.93,tone));
  return mix(cool,warm,smoothstep(.37,.61,tone));
}
float starDisc(){return 1.-smoothstep(.36,.50,length(gl_PointCoord-.5));}
`;
