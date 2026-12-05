/**
 * OptiTrack — Moon.
 *
 * Built to sit beside `earth.js` in the same pipeline: the same world-space
 * sun direction, the same tangent-frame relief mapping off the body's own
 * spin axis, the same linear-HDR output with tone mapping left to OutputPass
 * at the end of the post chain.
 *
 * Where it deliberately differs from the Earth, it differs because the Moon
 * is airless, and every one of those differences is a physical statement:
 *
 *   NO CLOUD SHELL   nothing to put there.
 *   NO HAZE, NO LIMB the Earth's two atmospheric shells are exactly what a
 *                    body with no atmosphere must not have. Copying them over
 *                    would be the clearest possible tell that this is Earth
 *                    with a grey texture on it.
 *   SHARP TERMINATOR no atmosphere means no scattering past the geometric
 *                    day/night line. The Earth's terminator is soft and
 *                    reddened over several degrees; this one is a hard edge.
 *   NEUTRAL SUNLIGHT no air path to redden the light, so the Moon must not
 *                    inherit the Earth's sunset tint.
 *   EARTHSHINE       the one light the Moon gets that the Earth does not:
 *                    sunlight bounced off Earth onto the lunar night side,
 *                    blue because it has already been through our atmosphere.
 *
 * Surface data is real: LROC WAC colour over a LOLA elevation-derived normal
 * map. See `public/textures/MOON_ASSET_PROVENANCE.md`.
 */

import * as THREE from 'three';

/* Matches earth.js: world normal, world position, uv. */
const COMMON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  void main() {
    vUv = uv;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vPosW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SURFACE_FRAG = /* glsl */ `
  uniform sampler2D uAlbedo;
  uniform sampler2D uNormalMap;
  uniform vec3 uSunDir;       // world space, Moon -> Sun, normalised
  uniform vec3 uCamPos;
  uniform vec3 uAxis;         // world-space north pole, for the tangent frame
  uniform vec3 uEarthDir;     // world space, Moon -> Earth, normalised
  uniform float uBump;
  uniform float uEarthshine;
  uniform float uExposure;
  uniform float uContrast;
  uniform float uSaturation;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPosW;

  void main() {
    vec3 N = normalize(vNormalW);

    // Same tangent construction as the Earth: built from the body's own spin
    // axis so relief stays correct under libration and axial tilt.
    vec3 T = normalize(cross(uAxis, N));
    vec3 B = cross(N, T);
    vec3 nm = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
    vec3 Nb = normalize(T * (nm.x * uBump) + B * (nm.y * uBump) + N * nm.z);

    // Geometric lambert places the terminator; the bumped one shades craters.
    float lam  = dot(N,  uSunDir);
    float lamB = dot(Nb, uSunDir);

    // ---- albedo grading -------------------------------------------------
    // The LROC mosaic is a calibrated scientific product, not a photograph:
    // its dynamic range is compressed and its colour close to neutral. Dropped
    // into the scene raw it reads as flat grey card next to a graded Earth.
    //
    // The Earth surface shader has the same problem with raw Blue Marble
    // albedo and answers it the same way — a small gamma, then a saturation
    // lift — so this is the Earth's own treatment, retuned for a surface whose
    // real contrast is maria against highlands rather than ocean against land.
    // The pivot is the mosaic's own mid-grey, so highlands brighten and maria
    // deepen around it instead of the whole disc getting lighter.
    vec3 albedo = texture2D(uAlbedo, vUv).rgb;
    albedo = pow(albedo, vec3(1.12));
    albedo = clamp((albedo - 0.38) * uContrast + 0.38, 0.0, 1.0);
    // White balance. The LROC mosaic carries a global warm cast, and a
    // saturation lift multiplies that cast along with the real variation —
    // which turns the whole disc sepia. Neutralising the cast first means the
    // saturation afterwards brings out the genuine difference between mare
    // basalt and highland anorthosite instead of just making it browner.
    albedo *= vec3(0.965, 1.0, 1.065);
    float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
    albedo = clamp(mix(vec3(lum), albedo, uSaturation), 0.0, 1.0);

    // Airless: the day/night edge is a hard geometric line. This smoothstep is
    // one pixel of anti-aliasing, not atmosphere — the Earth's equivalent is
    // an order of magnitude wider and carries a sunset gradient. Crater rims
    // catching light past the terminator come from the bumped normal, which is
    // exactly how the real limb behaves.
    float shadow = smoothstep(-0.012, 0.022, lam);

    // Lommel-Seeliger. Lunar regolith backscatters strongly, which is why a
    // full Moon reads as a flat disc rather than a shaded ball — pure Lambert
    // darkens the limb far more than the real surface does. Mixed with
    // Lambert rather than used alone, the usual compromise for the Moon.
    vec3 V = normalize(uCamPos - vPosW);
    float mu0 = max(lamB, 0.0);
    float mu  = max(dot(Nb, V), 0.0);
    float ls  = mu0 / max(mu0 + mu, 1e-3);
    float shade = mix(mu0, ls * 1.30, 0.62) * shadow;

    // Neutral sunlight: no air path, so no reddening. Deliberately NOT the
    // Earth's graze-tinted sun colour.
    vec3 col = albedo * vec3(1.0, 0.985, 0.960) * shade * 1.46;

    // Faint global term, as on the Earth: the night side should be dark, not
    // dead. Cooler and dimmer than the Earth's, which has an atmosphere to
    // scatter light around the terminator.
    col += albedo * vec3(0.012, 0.015, 0.022);

    // Earthshine on the night side.
    float night = 1.0 - shadow;
    float toEarth = max(dot(Nb, uEarthDir), 0.0);
    col += albedo * vec3(0.34, 0.46, 0.78) * toEarth * night * uEarthshine;

    gl_FragColor = vec4(col * uExposure, 1.0);
  }
`;

/**
 * @param radius       scene units
 * @param loadTexture  the scene's shared loader (anisotropy, colour space)
 * @param sharedUniforms  { uSunDir, uCamPos } — shared objects, not copies
 * @param earthCentre  world position the near side is locked to
 */
export function createMoon({ radius, loadTexture, sharedUniforms, earthCentre }) {
  const group = new THREE.Group();

  // Tidal lock. `facing` is re-aimed at the Earth every frame, so its local
  // +Z is the Earth-facing axis; `tilt` tips the pole without disturbing that
  // axis (a rotation about Z leaves Z invariant); `mesh` carries the fixed
  // offset that brings the map's near-side meridian onto +Z.
  const facing = new THREE.Group();
  group.add(facing);

  const tilt = new THREE.Group();
  tilt.rotation.z = -0.117; // 6.7 degrees, the Moon's axial tilt to the ecliptic
  facing.add(tilt);

  // 4K, matching `earth_day_4k.jpg`. The Moon carries no cloud, night or
  // specular map, so its whole texture budget goes into these two — which
  // puts it at roughly the Earth's total, not on top of it.
  const albedo = loadTexture('/textures/moon_color_4k.jpg');
  const normalMap = loadTexture('/textures/moon_normal_4k.jpg', { srgb: false });

  const axisUniform = { value: new THREE.Vector3(0, 1, 0) };
  const earthDirUniform = { value: new THREE.Vector3(0, 0, 1) };

  const surfaceUniforms = {
    uAlbedo: { value: albedo },
    uNormalMap: { value: normalMap },
    uSunDir: sharedUniforms.uSunDir,
    uCamPos: sharedUniforms.uCamPos,
    uAxis: axisUniform,
    uEarthDir: earthDirUniform,
    uBump: { value: 1.30 },
    uEarthshine: { value: 0.18 },
    uExposure: { value: 1.0 },
    uContrast: { value: 1.42 },
    uSaturation: { value: 1.25 },
  };

  const surface = new THREE.Mesh(
    // Same tessellation as the Earth's surface shell. The Moon is smaller on
    // screen but the camera is allowed much closer to it, so the silhouette
    // has to stay clean at the near end of the zoom range.
    new THREE.SphereGeometry(radius, 160, 96),
    new THREE.ShaderMaterial({
      vertexShader: COMMON_VERT,
      fragmentShader: SURFACE_FRAG,
      uniforms: surfaceUniforms,
    }),
  );
  surface.renderOrder = 0;

  // The LROC mosaic is equirectangular from 0 degrees longitude, and three's
  // sphere UVs put u = 0 at -X. The maria-bearing near side is centred near
  // u = 0.48, so this brings that meridian onto local +Z.
  const NEAR_SIDE_U = 0.48;
  surface.rotation.y = Math.PI * 0.5 - NEAR_SIDE_U * Math.PI * 2;
  tilt.add(surface);

  const q = new THREE.Quaternion();

  return {
    group,
    radius,
    /** No atmosphere, so the solid body is the whole of it. */
    occluderRadius: radius,
    surface,
    update(dt, elapsed) {
      facing.lookAt(earthCentre);
      // Physical libration. The real Moon rocks about +-8 degrees in
      // longitude and +-7 in latitude over a month, which is why rather more
      // than half its surface is visible from Earth over time. Without this
      // the near side sits unnaturally rigid next to a scene where everything
      // else is moving.
      facing.rotateY(Math.sin(elapsed * 0.035) * 0.14);
      facing.rotateX(Math.sin(elapsed * 0.029 + 1.1) * 0.12);

      surface.getWorldQuaternion(q);
      axisUniform.value.set(0, 1, 0).applyQuaternion(q);
      earthDirUniform.value.copy(earthCentre).sub(group.position).normalize();
    },
  };
}
