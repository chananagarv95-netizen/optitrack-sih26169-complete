/**
 * OptiTrack mission scene — evolved from the approved Codex build
 * (`optitrack_manual_nasa_style_v1/scene-enhanced.js`) into a NASA Eyes-style
 * interactive spatial viewport.
 *
 * Keep this original OptiTrack implementation independent. NASA Eyes is used
 * only as a quality benchmark for spatial behavior, label treatment and UI
 * restraint; do not copy NASA runtime bundles or source into this project.
 * React-facing deviations from the standalone build are:
 *
 *   1. IIFE -> exported `createOptiTrackScene(container)` factory, so React can
 *      mount/unmount it. `window.setOptiTrackPerspective` / `window.setSimRate`
 *      are returned as `setPerspective` / `setSimRate` instead of globals.
 *   2. `renderer.outputEncoding = THREE.sRGBEncoding` -> `outputColorSpace =
 *      THREE.SRGBColorSpace` (the r128 API was removed in r152+; without this
 *      the approved colour grade silently would not apply under three 0.184).
 *   3. Listener/rAF handles retained for `dispose()` so the scene tears down
 *      cleanly on route change.
 */

import * as THREE from "three";

/**
 * @param container  host element; the renderer canvas is appended to it
 * @param handlers   optional, purely informational callbacks so React can
 *                   mirror the scene's own selection/hover state. They observe
 *                   the scene; they never drive its appearance.
 */
export function createOptiTrackScene(container, handlers = {}) {
  if (!container) return null;
  const onSelect = typeof handlers.onSelect === 'function' ? handlers.onSelect : null;
  const onHover = typeof handlers.onHover === 'function' ? handlers.onHover : null;

  const telemetryMode = handlers.telemetryMode === true;
  let telemetry = null;
  function setTelemetry(value) { telemetry = value; container.dataset.telemetryFrame = String(value?.frame ?? ''); }

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.000075);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 12000);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 1);
  if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // r128 `outputEncoding`/`sRGBEncoding` was removed in three r152+.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1.18;
  container.appendChild(renderer.domElement);
  container.style.position = container.style.position || 'relative';
  renderer.domElement.style.display = 'block';

  const rand = seededRandom(26169);
  const earthCenter = new THREE.Vector3(-180, -88, -130);
  const sunPosition = new THREE.Vector3(1650, 680, -1320);
  const reusableA = new THREE.Vector3();
  const reusableB = new THREE.Vector3();
  const reusableC = new THREE.Vector3();
  const textureLoader = new THREE.TextureLoader();

  const earthGroup = new THREE.Group();
  earthGroup.position.copy(earthCenter);
  scene.add(earthGroup);

  const sunLight = new THREE.DirectionalLight(0xffb56b, 3.4);
  sunLight.position.copy(sunPosition);
  scene.add(sunLight);

  const sunPoint = new THREE.PointLight(0xff6a00, 1.8, 5200, 1.55);
  sunPoint.position.copy(sunPosition);
  scene.add(sunPoint);

  scene.add(new THREE.AmbientLight(0x090d14, 0.3));
  const rimLight = new THREE.DirectionalLight(0x8fbfff, 0.5);
  rimLight.position.set(-900, 180, 720);
  scene.add(rimLight);

  const starField = createStarField(15800);
  scene.add(starField.points);

  const milkyWayBand = createMilkyWayBand(2350);
  scene.add(milkyWayBand);

  const dustField = createDustField(1250);
  scene.add(dustField.points);

  const sunMain = makeGlowSprite([
    [0.0, 'rgba(255, 244, 214, 1)'],
    [0.1, 'rgba(255, 172, 56, 0.98)'],
    [0.34, 'rgba(255, 80, 0, 0.72)'],
    [0.62, 'rgba(126, 28, 0, 0.22)'],
    [1.0, 'rgba(0, 0, 0, 0)']
  ], 512);
  sunMain.position.copy(sunPosition);
  sunMain.scale.set(760, 760, 1);
  scene.add(sunMain);

  const sunCore = makeGlowSprite([
    [0.0, 'rgba(255, 251, 230, 1)'],
    [0.26, 'rgba(255, 128, 18, 0.92)'],
    [0.8, 'rgba(255, 54, 0, 0.08)'],
    [1.0, 'rgba(0, 0, 0, 0)']
  ], 256);
  sunCore.position.copy(sunPosition);
  sunCore.scale.set(210, 210, 1);
  scene.add(sunCore);

  const sunRays = makeSunRaySprite();
  sunRays.position.copy(sunPosition);
  sunRays.scale.set(540, 540, 1);
  scene.add(sunRays);

  const sunSurface = new THREE.Mesh(
    new THREE.SphereGeometry(82, 64, 64),
    new THREE.MeshBasicMaterial({
      map: createSunTexture(),
      color: 0xff8b18
    })
  );
  sunSurface.position.copy(sunPosition);
  scene.add(sunSurface);

  const earthRadius = 252;
  const planetSpin = new THREE.Group();
  planetSpin.rotation.z = -0.18;
  earthGroup.add(planetSpin);

  const earthTexture = loadSceneTexture('/textures/earth_atmos_2048.jpg');
  const earthNormalTexture = loadSceneTexture('/textures/earth_normal_2048.jpg', { colorSpace: false });
  const earthSpecularTexture = loadSceneTexture('/textures/earth_specular_2048.jpg', { colorSpace: false });
  const cloudTexture = loadSceneTexture('/textures/earth_clouds_1024.png');
  const cityTexture = loadSceneTexture('/textures/earth_lights_2048.png');

  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius, 128, 128),
    new THREE.MeshPhongMaterial({
      map: earthTexture,
      normalMap: earthNormalTexture,
      normalScale: new THREE.Vector2(0.28, 0.28),
      specularMap: earthSpecularTexture,
      specular: new THREE.Color(0x5f9bd2),
      shininess: 13,
      emissive: 0x03142c,
      emissiveIntensity: 0.08
    })
  );
  planetSpin.add(earthMesh);

  const cloudMesh = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius * 1.012, 96, 96),
    new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.58,
      depthWrite: false
    })
  );
  planetSpin.add(cloudMesh);

  const cityMesh = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius * 1.006, 96, 96),
    new THREE.MeshBasicMaterial({
      map: cityTexture,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  planetSpin.add(cityMesh);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius * 1.055, 96, 96),
    new THREE.ShaderMaterial({
      vertexShader: [
        'varying vec3 vNormal;',
        'varying vec3 vPosition;',
        'void main() {',
        '  vNormal = normalize(normalMatrix * normal);',
        '  vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vNormal;',
        'varying vec3 vPosition;',
        'void main() {',
        '  vec3 viewDir = normalize(-vPosition);',
        '  float rim = pow(0.78 - dot(vNormal, viewDir), 2.35);',
        '  vec3 blue = vec3(0.2, 0.56, 0.95);',
        '  gl_FragColor = vec4(blue, clamp(rim, 0.0, 1.0) * 0.72);',
        '}'
      ].join('\n'),
      transparent: true,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  planetSpin.add(atmosphere);

  const atmosphereHalo = makeGlowSprite([
    [0.0, 'rgba(112, 190, 255, 0.14)'],
    [0.44, 'rgba(42, 130, 230, 0.075)'],
    [1.0, 'rgba(0, 0, 0, 0)']
  ], 256);
  atmosphereHalo.position.copy(earthCenter);
  atmosphereHalo.scale.set(earthRadius * 2.58, earthRadius * 2.58, 1);
  scene.add(atmosphereHalo);

  const orbitConfigs = {
    chaser: { a: 438, b: 372, y: 82, color: 0x69d9ff, opacity: 0.54, dash: true, dashSize: 9, gapSize: 7, euler: [0.04, 0.0, 0.0] },
    artemis: { a: 635, b: 560, y: 154, color: 0xf5a33f, opacity: 0.42, dash: false, euler: [0.24, 0.18, -0.18] },
    polar: { a: 404, b: 404, y: 360, color: 0xcbd5e1, opacity: 0.22, dash: true, dashSize: 7, gapSize: 10, euler: [1.52, 0.0, 0.38] },
    geo: { a: 585, b: 520, y: 55, color: 0x9aa8ba, opacity: 0.24, dash: false, euler: [0.03, 0.0, 0.08] },
    nav: { a: 514, b: 455, y: 230, color: 0x9a73e8, opacity: 0.32, dash: true, dashSize: 10, gapSize: 12, euler: [-0.42, 0.2, 0.52] },
    asteroid: { a: 720, b: 620, y: -214, color: 0xeab94b, opacity: 0.28, dash: true, dashSize: 18, gapSize: 12, euler: [0.38, -0.18, -0.42] }
  };

  Object.keys(orbitConfigs).forEach((key) => {
    const line = createOrbitLine(orbitConfigs[key]);
    line.userData.orbitKey = key;
    earthGroup.add(line);
  });

  const transferArc = createOrbitLine({
    a: 770,
    b: 650,
    y: 245,
    color: 0xff8a2d,
    opacity: 0.5,
    dash: true,
    dashSize: 15,
    gapSize: 11,
    euler: [0.22, -0.08, -0.32],
    start: -0.3,
    end: Math.PI * 1.35
  });
  earthGroup.add(transferArc);

  const spacecraftGroup = createOptiTrackSatellite(1.18);
  spacecraftGroup.position.copy(getOrbitPoint(0.85, orbitConfigs.chaser));
  earthGroup.add(spacecraftGroup);

  const artemisGroup = createArtemisVehicle(1.75);
  artemisGroup.position.copy(getOrbitPoint(2.28, orbitConfigs.artemis));
  earthGroup.add(artemisGroup);

  const navSatGroup = createCommsSatellite(0.96);
  navSatGroup.position.copy(getOrbitPoint(4.72, orbitConfigs.nav));
  earthGroup.add(navSatGroup);

  const asteroidGroup = createAsteroidObject(1.25);
  asteroidGroup.position.copy(getOrbitPoint(5.34, orbitConfigs.asteroid));
  earthGroup.add(asteroidGroup);

  const beaconNode = new THREE.Group();
  beaconNode.position.set(625, 275, -400);
  scene.add(beaconNode);

  const relaySatellite = createCommsSatellite(1.42);
  relaySatellite.rotation.y = -0.85;
  beaconNode.add(relaySatellite);

  const beaconCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(8, 1),
    new THREE.MeshBasicMaterial({ color: 0x4ee7ff, wireframe: true, transparent: true, opacity: 0.9 })
  );
  beaconNode.add(beaconCore);

  const beaconGlow = makeGlowSprite([
    [0.0, 'rgba(99, 233, 255, 1)'],
    [0.32, 'rgba(56, 189, 248, 0.66)'],
    [1.0, 'rgba(0, 0, 0, 0)']
  ], 256);
  beaconGlow.scale.set(105, 105, 1);
  beaconNode.add(beaconGlow);

  const chaserLabel = makeLabelSprite('OPTITRACK SC-01', '#38d8ff');
  chaserLabel.position.set(0, 48, 0);
  spacecraftGroup.add(chaserLabel);

  const artemisLabel = makeLabelSprite('ARTEMIS-II CLASS VEHICLE', '#ffb35f');
  artemisLabel.position.set(0, 66, 0);
  artemisGroup.add(artemisLabel);

  const relayLabel = makeLabelSprite('GEO RELAY RX-09', '#48f2b2');
  relayLabel.position.set(0, 58, 0);
  beaconNode.add(relayLabel);

  const asteroidLabel = makeLabelSprite('2 BIG SATELLITE', '#38d8ff');
  asteroidLabel.position.set(0, 40, 0);
  asteroidGroup.add(asteroidLabel);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(99, 99);
  const pickables = [];
  const hoverLabel = document.createElement('div');
  hoverLabel.style.cssText = [
    'position:absolute',
    'left:0',
    'top:0',
    'transform:translate3d(-50%, -112%, 0)',
    'pointer-events:none',
    'opacity:0',
    'transition:opacity 160ms ease',
    'font-family:var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
    'font-size:11px',
    'line-height:1.35',
    'color:rgba(226, 242, 255, .86)',
    'text-shadow:0 0 14px rgba(0, 0, 0, .95)',
    'z-index:2'
  ].join(';');
  container.appendChild(hoverLabel);

  function addPickTarget(parent, mode, label, sublabel, radius, localPosition = new THREE.Vector3()) {
    const target = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 18, 12),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    target.position.copy(localPosition);
    target.userData.pick = { mode, label, sublabel, parent };
    parent.add(target);
    pickables.push(target);
    return target;
  }

  addPickTarget(earthGroup, 'orbit', 'EARTH', 'MISSION FRAME', earthRadius * 1.05);
  addPickTarget(spacecraftGroup, 'spacecraft', 'OPTITRACK LLCD', 'OPTICAL TERMINAL', 58);
  addPickTarget(artemisGroup, 'boresight', 'ARTEMIS II', 'CREW VEHICLE', 72);
  addPickTarget(beaconNode, 'beacon', 'DSN BEACON', 'RECEIVER NODE', 76);
  addPickTarget(asteroidGroup, 'asteroid', 'ASTEROID', '2 BIG SATELLITE', 46);

  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 1, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x7de7ff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  const beamHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(7.4, 7.4, 1, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x18aaff,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  scene.add(beamHalo);
  scene.add(beamCore);

  const trackingConeGeometry = new THREE.ConeGeometry(52, 220, 40, 1, true);
  trackingConeGeometry.rotateX(Math.PI);
  trackingConeGeometry.translate(0, 110, 0);
  const trackingCone = new THREE.Mesh(
    trackingConeGeometry,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.105,
      wireframe: true,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  scene.add(trackingCone);

  let isDragging = false;
  let previousPointer = { x: 0, y: 0 };
  let pointerDown = { x: 0, y: 0 };
  let dragDistance = 0;
  let hoveredPick = null;
  let hoveredId = null;
  let pressStartedOnCanvas = false;
  let activePointerId = null;
  let selectedMode = 'orbit';
  let sphericalRotation = { theta: 0.56, phi: 1.18, radius: 1320 };
  let targetLookAt = new THREE.Vector3(145, -34, -98);
  let cameraRotation = Object.assign({}, sphericalRotation);
  let cameraLookAt = targetLookAt.clone();

  function updateCameraPosition(delta = 1) {
    const ease = delta >= 1 ? 1 : 1 - Math.pow(0.001, Math.max(0.001, delta) * 1.35);
    cameraRotation.theta += (sphericalRotation.theta - cameraRotation.theta) * ease;
    cameraRotation.phi += (sphericalRotation.phi - cameraRotation.phi) * ease;
    cameraRotation.radius += (sphericalRotation.radius - cameraRotation.radius) * ease;
    cameraLookAt.lerp(targetLookAt, ease);
    camera.position.x = cameraLookAt.x + cameraRotation.radius * Math.sin(cameraRotation.phi) * Math.cos(cameraRotation.theta);
    camera.position.y = cameraLookAt.y + cameraRotation.radius * Math.cos(cameraRotation.phi);
    camera.position.z = cameraLookAt.z + cameraRotation.radius * Math.sin(cameraRotation.phi) * Math.sin(cameraRotation.theta);
    camera.lookAt(cameraLookAt);
  }
  updateCameraPosition();

  function syncPointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function updateHoverLabel() {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    hoveredPick = hit ? hit.object : null;
    container.style.cursor = hoveredPick ? (isDragging ? 'grabbing' : 'pointer') : (isDragging ? 'grabbing' : 'grab');

    if (!hoveredPick) {
      hoverLabel.style.opacity = '0';
      if (hoveredId !== null) {
        hoveredId = null;
        if (onHover) onHover(null);
      }
      return;
    }

    const data = hoveredPick.userData.pick;
    if (hoveredId !== data.mode) {
      hoveredId = data.mode;
      if (onHover) onHover({ mode: data.mode, label: data.label, sublabel: data.sublabel });
    }
    hoveredPick.getWorldPosition(reusableC);
    reusableC.project(camera);
    const viewportWidth = container.clientWidth || width;
    const viewportHeight = container.clientHeight || height;
    const x = (reusableC.x * 0.5 + 0.5) * viewportWidth;
    const y = (-reusableC.y * 0.5 + 0.5) * viewportHeight;
    hoverLabel.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -112%)`;
    hoverLabel.innerHTML = `<span style="color:rgba(125,231,255,.92)">${data.label}</span><br><span style="color:rgba(148,163,184,.72)">${data.sublabel}</span>`;
    hoverLabel.style.opacity = '1';
  }

  function handlePointerDown(event) {
    isDragging = true;
    pressStartedOnCanvas = true;
    dragDistance = 0;
    pointerDown = { x: event.clientX, y: event.clientY };
    previousPointer = { x: event.clientX, y: event.clientY };
    activePointerId = event.pointerId;
    syncPointer(event);
    canvas.setPointerCapture(event.pointerId);
  }

  function handlePointerUp(event) {
    syncPointer(event);
    isDragging = false;
    if (activePointerId !== null) {
      // Release explicitly: a capture left dangling routes later pointer
      // events here even when the user is interacting with the HUD above the
      // canvas, which would let a stray release re-select whatever the ray
      // last happened to be over.
      try {
        canvas.releasePointerCapture(activePointerId);
      } catch {
        /* already released */
      }
      activePointerId = null;
    }
    // Only a press that began on the canvas counts as a pick. Clicks that
    // started on an overlay control must never move the selection.
    if (pressStartedOnCanvas && dragDistance < 7 && hoveredPick) {
      setPerspective(hoveredPick.userData.pick.mode);
    }
    pressStartedOnCanvas = false;
  }

  function handlePointerCancel() {
    isDragging = false;
    pressStartedOnCanvas = false;
    activePointerId = null;
  }

  function handlePointerMove(event) {
    syncPointer(event);
    if (!isDragging) return;
    const deltaX = event.clientX - previousPointer.x;
    const deltaY = event.clientY - previousPointer.y;
    dragDistance = Math.max(dragDistance, Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y));
    sphericalRotation.theta -= deltaX * 0.0045;
    sphericalRotation.phi = Math.max(0.18, Math.min(Math.PI - 0.18, sphericalRotation.phi - deltaY * 0.0045));
    previousPointer = { x: event.clientX, y: event.clientY };
  }

  function handleWheel(event) {
    event.preventDefault();
    sphericalRotation.radius = Math.max(260, Math.min(2400, sphericalRotation.radius + event.deltaY * 0.86));
  }

  function handlePointerLeave() {
    // Park the ray off-screen so nothing stays "hovered" once the cursor is
    // over the HUD.
    pointer.set(99, 99);
  }

  // Bound to the canvas rather than the container: the container also hosts
  // the hover label, and binding lower keeps HUD interaction out of the
  // scene's input path entirely.
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('wheel', handleWheel, { passive: false });

  function setPerspective(mode) {
    if (mode !== selectedMode) {
      selectedMode = mode;
      if (onSelect) onSelect(mode);
    }
    if (mode === 'orbit') {
      sphericalRotation = { theta: 0.56, phi: 1.18, radius: 1320 };
      targetLookAt.set(145, -34, -98);
    } else if (mode === 'spacecraft') {
      sphericalRotation = { theta: 1.0, phi: 1.08, radius: 760 };
      spacecraftGroup.getWorldPosition(targetLookAt);
    } else if (mode === 'beacon') {
      sphericalRotation = { theta: 0.28, phi: 1.02, radius: 560 };
      targetLookAt.copy(beaconNode.position);
    } else if (mode === 'boresight') {
      sphericalRotation = { theta: 0.74, phi: 1.08, radius: 640 };
      targetLookAt.copy(beaconNode.position).lerp(spacecraftGroup.getWorldPosition(new THREE.Vector3()), 0.42);
      if (telemetryMode) {
        // Frame the fixed virtual camera and its image plane, including before
        // the first observation arrives. View position is not a tracked value.
        spacecraftGroup.getWorldPosition(targetLookAt);
        targetLookAt.z -= 200;
        updateCameraPosition();
      }
    } else if (mode === 'asteroid') {
      sphericalRotation = { theta: 0.42, phi: 1.1, radius: 520 };
      asteroidGroup.getWorldPosition(targetLookAt);
    }
  }

  let timeRate = 1.0;
  function setSimRate(rate) {
    timeRate = rate;
  }

  /**
   * Zoom by a signed amount, using exactly the same clamp as the wheel
   * handler so the on-screen buttons and the wheel cannot disagree.
   */
  function zoomBy(delta) {
    sphericalRotation.radius = Math.max(
      260,
      Math.min(2400, sphericalRotation.radius + delta),
    );
  }

  function getZoom() {
    return { radius: sphericalRotation.radius, min: 260, max: 2400 };
  }

  function getSelection() {
    return selectedMode;
  }

  // The video panel reuses the spacecraft, beacon and pointing cone. Hide the
  // orbital backdrop only in this mode so it cannot obscure the actual trace.
  if (telemetryMode) {
    for (const child of earthGroup.children) child.visible = child === spacecraftGroup;
  }
  const clock = new THREE.Clock();
  let chaserAngle = 0.85;
  let artemisAngle = 2.28;
  let navAngle = 4.72;
  let asteroidAngle = 5.34;

  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    const wallDelta = Math.min(clock.getDelta(), 0.04);
    const delta = telemetryMode ? 0 : wallDelta * timeRate;
    const elapsed = telemetryMode ? (telemetry?.t ?? 0) : clock.getElapsedTime();

    starField.material.uniforms.uTime.value = elapsed;
    starField.points.rotation.y += delta * 0.0018;
    starField.points.rotation.x += delta * 0.0004;
    milkyWayBand.rotation.z += delta * 0.001;

    updateDust(dustField, delta, elapsed);

    planetSpin.rotation.y += delta * 0.038;
    cloudMesh.rotation.y += delta * 0.018;
    cityMesh.rotation.y += delta * 0.038;
    atmosphere.rotation.y -= delta * 0.01;

    chaserAngle += delta * 0.086;
    artemisAngle += delta * 0.036;
    navAngle += delta * 0.052;
    asteroidAngle += delta * 0.029;

    spacecraftGroup.position.copy(getOrbitPoint(chaserAngle, orbitConfigs.chaser));
    artemisGroup.position.copy(getOrbitPoint(artemisAngle, orbitConfigs.artemis));
    navSatGroup.position.copy(getOrbitPoint(navAngle, orbitConfigs.nav));
    asteroidGroup.position.copy(getOrbitPoint(asteroidAngle, orbitConfigs.asteroid));

    spacecraftGroup.getWorldPosition(reusableA);
    artemisGroup.getWorldPosition(reusableB);
    navSatGroup.getWorldPosition(reusableC);

    const virtualAim = telemetryMode
      ? reusableA.clone().add(new THREE.Vector3((telemetry?.gimbalX ?? 0)*160, (telemetry?.gimbalY ?? 0)*160, -400))
      : beaconNode.position;
    if (telemetryMode) {
      const valid = telemetry?.targetX != null && telemetry?.targetY != null;
      beaconNode.visible = valid;
      if (valid) beaconNode.position.copy(reusableA).add(new THREE.Vector3(telemetry.targetX*160,telemetry.targetY*160,-400));
      beamCore.visible = beamHalo.visible = trackingCone.visible = telemetry !== null;
      container.dataset.telemetryTarget = valid ? `${telemetry.targetX},${telemetry.targetY}` : '';
      container.dataset.telemetryGimbal = telemetry ? `${telemetry.gimbalX},${telemetry.gimbalY}` : '';
    }
    spacecraftGroup.lookAt(virtualAim);
    artemisGroup.lookAt(earthCenter);
    navSatGroup.lookAt(earthCenter);
    asteroidGroup.rotation.x += delta * 0.35;
    asteroidGroup.rotation.y += delta * 0.58;
    relaySatellite.rotation.y += delta * 0.35;

    beaconCore.rotation.x += delta * 0.75;
    beaconCore.rotation.y += delta * 1.3;
    beaconGlow.material.opacity = 0.8 + Math.sin(elapsed * 3.5) * 0.13;

    alignCylinderBetween(beamCore, reusableA, virtualAim);
    alignCylinderBetween(beamHalo, reusableA, virtualAim);
    beamCore.material.opacity = 0.72 + Math.sin(elapsed * 14.5) * 0.18;
    beamHalo.material.opacity = 0.095 + Math.sin(elapsed * 9.5) * 0.03;

    const beamDir = virtualAim.clone().sub(reusableA).normalize();
    trackingCone.position.copy(reusableA);
    trackingCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), beamDir);

    sunMain.material.opacity = 0.92 + Math.sin(elapsed * 0.7) * 0.05;
    sunCore.material.opacity = 0.9 + Math.sin(elapsed * 1.4) * 0.07;
    sunRays.material.opacity = 0.54 + Math.sin(elapsed * 0.9) * 0.08;
    sunSurface.rotation.y += delta * 0.05;

    if (!isDragging) {
      sphericalRotation.theta += delta * 0.010;
    }
    updateCameraPosition(delta);
    updateHoverLabel();
    renderer.render(scene, camera);
  }

  animate();

  function handleResize() {
    const nextWidth = container.clientWidth || window.innerWidth;
    const nextHeight = container.clientHeight || window.innerHeight;
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight);
  }
  window.addEventListener('resize', handleResize);

  function seededRandom(seed) {
    let value = seed >>> 0;
    return function() {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomRange(min, max) {
    return min + (max - min) * rand();
  }

  function loadSceneTexture(path, options = {}) {
    const texture = textureLoader.load(path);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (options.colorSpace !== false) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function createSunTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const base = ctx.createRadialGradient(256, 256, 14, 256, 256, 256);
    base.addColorStop(0, '#fff6b5');
    base.addColorStop(0.18, '#ffc23a');
    base.addColorStop(0.46, '#ff7800');
    base.addColorStop(1, '#b32600');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 150; i++) {
      const x = randomRange(30, 482);
      const y = randomRange(30, 482);
      const radius = randomRange(7, 38);
      const hue = rand() > 0.5 ? '#ffd05a' : '#ff4f00';
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, hue);
      gradient.addColorStop(1, 'rgba(255, 72, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255, 244, 170, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      ctx.beginPath();
      const y = randomRange(60, 452);
      ctx.moveTo(50, y);
      for (let x = 70; x <= 462; x += 18) {
        ctx.lineTo(x, y + Math.sin(x * 0.035 + i) * randomRange(2, 10));
      }
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  function makeSunRaySprite() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const center = 256;

    const glow = ctx.createRadialGradient(center, center, 40, center, center, 252);
    glow.addColorStop(0, 'rgba(255, 202, 72, 0.0)');
    glow.addColorStop(0.36, 'rgba(255, 118, 0, 0.18)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.translate(center, center);
    for (let i = 0; i < 34; i++) {
      const angle = (i / 34) * Math.PI * 2;
      const inner = randomRange(68, 84);
      const outer = randomRange(160, 246);
      ctx.rotate(angle);
      const gradient = ctx.createLinearGradient(inner, 0, outer, 0);
      gradient.addColorStop(0, 'rgba(255, 210, 90, 0.74)');
      gradient.addColorStop(0.55, 'rgba(255, 94, 0, 0.25)');
      gradient.addColorStop(1, 'rgba(255, 94, 0, 0)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = randomRange(1, 3.6);
      ctx.beginPath();
      ctx.moveTo(inner, 0);
      ctx.lineTo(outer, 0);
      ctx.stroke();
      ctx.rotate(-angle);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
  }

  function createMilkyWayBand(count) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const x = randomRange(-900, 1450);
      const y = randomRange(-110, 90) + Math.sin(x * 0.004) * 46;
      const z = randomRange(-1480, -1050);
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const mix = rand();
      colors[i * 3] = 0.22 + mix * 0.28;
      colors[i * 3 + 1] = 0.42 + mix * 0.2;
      colors[i * 3 + 2] = 0.82 + mix * 0.18;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const band = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 3.45,
        vertexColors: true,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    band.rotation.z = -0.22;
    band.rotation.y = 0.28;
    return band;
  }

  function makeGlowSprite(stops, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    stops.forEach((stop) => gradient.addColorStop(stop[0], stop[1]));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.Sprite(material);
  }

  function makeLabelSprite(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fillRect(46, 38, 420, 52);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.65;
    ctx.strokeRect(46.5, 38.5, 419, 51);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = '700 24px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 65);
    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false
    }));
    sprite.scale.set(132, 33, 1);
    return sprite;
  }

  function createStarField(count) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const radius = randomRange(2600, 5600);
      const theta = randomRange(0, Math.PI * 2);
      const phi = Math.acos(randomRange(-1, 1));
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      const temp = rand();
      let color;
      if (temp > 0.82) color = [0.78, 0.98, 1.0];
      else if (temp > 0.61) color = [1.0, 0.98, 0.72];
      else color = [1.0, 1.0, 1.0];

      // ---- star magnitude distribution -------------------------------
      //
      // The previous draw was uniform over [2.25, 7.1] with a rare x3.35
      // multiplier, which gave nearly every star the same visual weight and
      // a handful of oversized outliers — the field read as a printed dot
      // screen rather than a sky.
      //
      // Real star counts rise steeply toward the faint end, so magnitude is
      // now drawn from a power-law-shaped curve: most stars land small, a
      // useful minority sit mid-scale, and only a few per cent reach the top
      // of the range. Brightness tracks size so the small ones actually
      // recede instead of all reading at one intensity.
      //
      // Mean size (~4.3) and the star count are held close to the previous
      // mean (~4.7) so field density, background level and cost are
      // unchanged. Nothing else in the scene is touched.
      const magnitude = Math.pow(rand(), 1.75);
      const standout = rand() > 0.995 ? 1.25 : 1; // a few brighter, never giant
      sizes[i] = (1.45 + 7.9 * magnitude) * standout;

      const luminance = 0.78 + 0.52 * magnitude;
      colors[i * 3] = color[0] * luminance;
      colors[i * 3 + 1] = color[1] * luminance;
      colors[i * 3 + 2] = color[2] * luminance;
      phases[i] = randomRange(0, Math.PI * 2);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aStarColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: [
        'attribute float aSize;',
        'attribute float aPhase;',
        'attribute vec3 aStarColor;',
        'varying vec3 vColor;',
        'varying float vPhase;',
        'void main() {',
        '  vColor = aStarColor;',
        '  vPhase = aPhase;',
        '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
        '  gl_PointSize = aSize * (500.0 / max(120.0, -mvPosition.z));',
        '  gl_Position = projectionMatrix * mvPosition;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform float uTime;',
        'varying vec3 vColor;',
        'varying float vPhase;',
        'void main() {',
        '  float d = length(gl_PointCoord - vec2(0.5));',
        '  float alpha = smoothstep(0.5, 0.05, d);',
        '  float twinkle = 0.76 + 0.24 * sin(uTime * 1.65 + vPhase);',
        '  gl_FragColor = vec4(vColor * (1.52 + twinkle * 0.68), alpha * twinkle * 1.74);',
        '}'
      ].join('\n'),
      transparent: true,
      vertexColors: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    return { points: new THREE.Points(geometry, material), material };
  }

  function createDustField(count) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = randomRange(-1050, 1180);
      positions[i * 3 + 1] = randomRange(-650, 760);
      positions[i * 3 + 2] = randomRange(-940, 920);
      speeds[i] = randomRange(8, 24);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xd8f4ff,
      size: 1.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    return { points: new THREE.Points(geometry, material), speeds };
  }

  function updateDust(field, delta, elapsed) {
    const positions = field.points.geometry.attributes.position.array;
    for (let i = 0; i < field.speeds.length; i++) {
      positions[i * 3 + 1] -= field.speeds[i] * delta;
      positions[i * 3] += Math.sin(elapsed * 0.6 + i) * delta * 1.4;
      if (positions[i * 3 + 1] < -720) {
        positions[i * 3 + 1] = 790;
        positions[i * 3] = randomRange(-1050, 1180);
        positions[i * 3 + 2] = randomRange(-940, 920);
      }
    }
    field.points.geometry.attributes.position.needsUpdate = true;
  }

  function getOrbitPoint(angle, config) {
    const local = new THREE.Vector3(
      Math.cos(angle) * config.a,
      Math.sin(angle) * config.y,
      Math.sin(angle) * config.b
    );
    const euler = new THREE.Euler(config.euler[0], config.euler[1], config.euler[2], 'XYZ');
    return local.applyEuler(euler);
  }

  function createOrbitLine(config) {
    const orbitWidthMultiplier = 1.2;
    const start = config.start == null ? 0 : config.start;
    const end = config.end == null ? Math.PI * 2 : config.end;
    const segments = config.end == null ? 320 : 190;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const t = start + (end - start) * (i / segments);
      points.push(getOrbitPoint(t, config));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const materialOptions = {
      color: config.color,
      transparent: true,
      opacity: Math.min(1, config.opacity * 1.04),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      linewidth: orbitWidthMultiplier
    };
    const material = config.dash
      ? new THREE.LineDashedMaterial(Object.assign({}, materialOptions, {
          dashSize: config.dashSize || 8,
          gapSize: config.gapSize || 6,
          scale: 1
        }))
      : new THREE.LineBasicMaterial(materialOptions);
    const line = new THREE.Line(geometry, material);
    if (config.dash) line.computeLineDistances();

    const tubeCurve = new THREE.CatmullRomCurve3(points, config.end == null);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(tubeCurve, segments, (config.thickness || 0.52) * orbitWidthMultiplier, 6, config.end == null),
      new THREE.MeshBasicMaterial({
        color: config.color,
        transparent: true,
        opacity: Math.min(0.18, config.opacity * 0.24),
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );

    const group = new THREE.Group();
    group.add(tube);
    group.add(line);
    return group;
  }

  function createSolarPanel(width, height, depth, color, gridColor) {
    const group = new THREE.Group();
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.75,
        side: THREE.DoubleSide,
        emissive: 0x031a3c,
        emissiveIntensity: 0.22
      })
    );
    group.add(panel);

    const linePoints = [];
    const xCells = 6;
    const yCells = 3;
    for (let i = 1; i < xCells; i++) {
      const x = -width / 2 + (width / xCells) * i;
      linePoints.push(new THREE.Vector3(x, -height / 2, depth / 2 + 0.08), new THREE.Vector3(x, height / 2, depth / 2 + 0.08));
    }
    for (let i = 1; i < yCells; i++) {
      const y = -height / 2 + (height / yCells) * i;
      linePoints.push(new THREE.Vector3(-width / 2, y, depth / 2 + 0.08), new THREE.Vector3(width / 2, y, depth / 2 + 0.08));
    }
    const grid = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(linePoints),
      new THREE.LineBasicMaterial({ color: gridColor, transparent: true, opacity: 0.44 })
    );
    group.add(grid);
    return group;
  }

  function createOptiTrackSatellite(scale) {
    const group = new THREE.Group();
    const busMat = new THREE.MeshStandardMaterial({ color: 0xd59b35, roughness: 0.26, metalness: 0.9 });
    const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x121b2c, roughness: 0.18, metalness: 0.82 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xaeb7c5, roughness: 0.22, metalness: 0.78 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.06,
      metalness: 0.96,
      emissive: 0x033d66,
      emissiveIntensity: 0.55
    });

    const bus = new THREE.Mesh(new THREE.BoxGeometry(24 * scale, 22 * scale, 20 * scale), busMat);
    group.add(bus);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(7 * scale, 7 * scale, 10 * scale, 32), graphiteMat);
    turret.position.set(0, 16 * scale, 0);
    group.add(turret);

    const aperture = new THREE.Mesh(new THREE.CylinderGeometry(5 * scale, 5 * scale, 8 * scale, 36), lensMat);
    aperture.position.set(0, 22 * scale, 8 * scale);
    aperture.rotation.x = Math.PI * 0.5;
    group.add(aperture);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(15 * scale, 7 * scale, 48, 1, true), metalMat);
    dish.position.set(0, 3 * scale, 18 * scale);
    dish.rotation.x = Math.PI * 0.5;
    group.add(dish);

    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.85 * scale, 0.85 * scale, 28 * scale, 10), metalMat);
      arm.position.set(side * 26 * scale, 0, 0);
      arm.rotation.z = Math.PI * 0.5;
      group.add(arm);

      const panel = createSolarPanel(54 * scale, 18 * scale, 1.6 * scale, 0x0b2f6f, 0x76d5ff);
      panel.position.set(side * 56 * scale, 0, 0);
      group.add(panel);
    });

    return group;
  }

  function createArtemisVehicle(scale) {
    const group = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.34, metalness: 0.28 });
    const heatMat = new THREE.MeshStandardMaterial({ color: 0x2a3039, roughness: 0.42, metalness: 0.45 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xb7bfcb, roughness: 0.2, metalness: 0.86 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd0a03e, roughness: 0.28, metalness: 0.82 });

    const service = new THREE.Mesh(new THREE.CylinderGeometry(10 * scale, 10 * scale, 28 * scale, 40), whiteMat);
    service.rotation.z = Math.PI * 0.5;
    group.add(service);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(10.8 * scale, 10.8 * scale, 3 * scale, 40), goldMat);
    band.rotation.z = Math.PI * 0.5;
    band.position.x = -10 * scale;
    group.add(band);

    const crew = new THREE.Mesh(new THREE.ConeGeometry(11.5 * scale, 16 * scale, 42), whiteMat);
    crew.rotation.z = -Math.PI * 0.5;
    crew.position.x = 20 * scale;
    group.add(crew);

    const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(11.6 * scale, 11.6 * scale, 2.3 * scale, 42), heatMat);
    heatShield.rotation.z = Math.PI * 0.5;
    heatShield.position.x = 11.2 * scale;
    group.add(heatShield);

    const docking = new THREE.Mesh(new THREE.TorusGeometry(4.7 * scale, 0.75 * scale, 16, 48), metalMat);
    docking.rotation.y = Math.PI * 0.5;
    docking.position.x = 29 * scale;
    group.add(docking);

    [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((dir) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scale, 0.55 * scale, 26 * scale, 10), metalMat);
      arm.position.set(dir[0] * 18 * scale, dir[1] * 18 * scale, dir[2] * 18 * scale);
      if (dir[1]) arm.rotation.z = Math.PI * 0.5;
      else arm.rotation.y = Math.PI * 0.5;
      group.add(arm);

      const panel = createSolarPanel(46 * scale, 13 * scale, 1.2 * scale, 0x123f8a, 0x91d4ff);
      panel.position.set(dir[0] * 36 * scale, dir[1] * 38 * scale, dir[2] * 38 * scale);
      if (dir[2]) panel.rotation.x = Math.PI * 0.5;
      group.add(panel);
    });

    const dish = new THREE.Mesh(new THREE.ConeGeometry(6.5 * scale, 4 * scale, 32, 1, true), metalMat);
    dish.position.set(-18 * scale, -12 * scale, 0);
    dish.rotation.z = Math.PI * 0.42;
    group.add(dish);

    return group;
  }

  function createCommsSatellite(scale) {
    const group = new THREE.Group();
    const busMat = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, roughness: 0.24, metalness: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2, metalness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd2a047, roughness: 0.3, metalness: 0.84 });

    const bus = new THREE.Mesh(new THREE.BoxGeometry(22 * scale, 18 * scale, 18 * scale), busMat);
    group.add(bus);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(17 * scale, 8 * scale, 48, 1, true), goldMat);
    dish.position.set(0, 0, 17 * scale);
    dish.rotation.x = Math.PI * 0.5;
    group.add(dish);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scale, 0.55 * scale, 30 * scale, 8), goldMat);
    antenna.position.set(0, 18 * scale, -4 * scale);
    group.add(antenna);

    [-1, 1].forEach((side) => {
      const panel = createSolarPanel(44 * scale, 15 * scale, 1.2 * scale, 0x0a3579, 0x78d7ff);
      panel.position.set(side * 44 * scale, 0, -3 * scale);
      group.add(panel);
    });

    const sensor = new THREE.Mesh(new THREE.SphereGeometry(3.2 * scale, 24, 16), darkMat);
    sensor.position.set(0, -12 * scale, 0);
    group.add(sensor);

    return group;
  }

  function createAsteroidObject(scale) {
    const group = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x5f6872,
      roughness: 0.92,
      metalness: 0.04
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x262d35,
      roughness: 0.96,
      metalness: 0.02
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xa8b0bc,
      roughness: 0.26,
      metalness: 0.78
    });

    const asteroid = new THREE.Mesh(new THREE.DodecahedronGeometry(16 * scale, 2), rockMat);
    asteroid.scale.set(1.35, 0.88, 1.02);
    asteroid.rotation.set(0.4, -0.25, 0.1);
    group.add(asteroid);

    for (let i = 0; i < 10; i++) {
      const pit = new THREE.Mesh(new THREE.SphereGeometry(randomRange(1.4, 4.2) * scale, 12, 8), darkMat);
      pit.position.set(randomRange(-14, 14) * scale, randomRange(-8, 9) * scale, randomRange(-10, 12) * scale);
      pit.scale.set(1, 0.22, 0.65);
      pit.rotation.set(randomRange(0, Math.PI), randomRange(0, Math.PI), randomRange(0, Math.PI));
      group.add(pit);
    }

    const probeBus = new THREE.Mesh(new THREE.BoxGeometry(8 * scale, 5 * scale, 5 * scale), metalMat);
    probeBus.position.set(23 * scale, 1 * scale, 0);
    group.add(probeBus);

    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.45 * scale, 18 * scale, 8), metalMat);
    boom.position.set(16 * scale, 0, 0);
    boom.rotation.z = Math.PI * 0.5;
    group.add(boom);

    [-1, 1].forEach((side) => {
      const panel = createSolarPanel(14 * scale, 6 * scale, 0.8 * scale, 0x0b3278, 0x6fcaff);
      panel.position.set(28 * scale, side * 8 * scale, 0);
      group.add(panel);
    });

    return group;
  }

  function alignCylinderBetween(mesh, start, end) {
    const direction = end.clone().sub(start);
    const length = direction.length();
    mesh.position.copy(start).add(direction.multiplyScalar(0.5));
    mesh.scale.set(1, length, 1);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
  }

  function dispose() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', handleResize);
    canvas.removeEventListener('pointerdown', handlePointerDown);
    canvas.removeEventListener('pointerup', handlePointerUp);
    canvas.removeEventListener('pointercancel', handlePointerCancel);
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerleave', handlePointerLeave);
    canvas.removeEventListener('wheel', handleWheel);
    renderer.dispose();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m && m.dispose && m.dispose());
      else if (mat && mat.dispose) mat.dispose();
    });
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    if (hoverLabel.parentNode === container) {
      container.removeChild(hoverLabel);
    }
  }

  return { setTelemetry, setPerspective, setSimRate, zoomBy, getZoom, getSelection, dispose };
}
