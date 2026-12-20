// Coordinates are expressed in viewport heights so the projected globe stays circular.
export const landingEarthShader = `
uniform sampler2D earthMap;
uniform float flightProgress;
vec3 openingEarth(vec3 sky, vec2 uv) {
  float visibility = smoothstep(0.06, 0.92, uIntro)
                   * (1.0 - smoothstep(0.015, 0.13, flightProgress));
  if (visibility <= 0.0) return sky;
  float aspect = uResolution.x / uResolution.y;
  float radius = min(0.455, aspect * 0.36);
  // A chord 0.32 radii beyond the centre leaves 70% of the disc on screen.
  vec2 centre = vec2(aspect - 0.32 * radius, aspect < 0.9 ? 0.64 : 0.50);
  vec2 point = (vec2(uv.x * aspect, uv.y) - centre) / radius;
  float d = length(point);
  if (d > 1.045) return sky;
  vec3 sun = normalize(vec3(-0.76, 0.42, 0.57));
  float rimLight = max(0.0, dot(point / max(d, 0.001), sun.xy));
  vec3 air = vec3(0.20, 0.54, 0.93) * (0.10 + 0.75 * rimLight);
  vec3 backdrop = sky + air * exp(-max(0.0, d - 1.0) * 145.0);
  vec3 normal = vec3(point, sqrt(max(0.0, 1.0 - d*d)));
  float tilt = -0.29;
  vec3 globe = vec3(cos(tilt)*normal.x - sin(tilt)*normal.y,
                    sin(tilt)*normal.x + cos(tilt)*normal.y, normal.z);
  vec2 mapUV = vec2(fract(0.67 + atan(globe.x, globe.z)/6.283185 + uTime*0.006),
                    0.5 + asin(clamp(globe.y, -1.0, 1.0))/3.141593);
  vec3 surface = texture2D(earthMap, mapUV).rgb;
  float sunlight = max(0.0, dot(normal, sun));
  vec3 planet = surface * (0.10 + 1.08 * sqrt(sunlight))
              + air * pow(1.0 - normal.z, 3.6) + vec3(.75,.48,.22) * rimLight * pow(1.0-normal.z,9.0);
  float edge = 1.4 / (uResolution.y * radius);
  return mix(sky, mix(planet, backdrop, smoothstep(1.0-edge, 1.0+edge, d)), visibility);
}`;
