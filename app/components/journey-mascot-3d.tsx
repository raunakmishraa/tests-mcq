'use client';

import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildSchoolboyMascot,
  CAREER_THEMES,
  MASCOT_COLORS,
  type CareerId,
  type MascotEmotionId,
  type MascotHairColor,
  type MascotMovementId,
} from './schoolboy-mascot-model';

export type { CareerId, MascotEmotionId, MascotHairColor, MascotMovementId };

export interface JourneyStageSpec {
  id: CareerId;
  label: string;
  shortLabel: string;
  field: string;
  note: string;
  accentHex: string;
  fallbackImage: string;
}

export interface MascotEmotionSpec {
  id: Exclude<MascotEmotionId, 'neutral'>;
  label: string;
  note: string;
  accentHex: string;
}

export interface MascotMovementSpec {
  id: MascotMovementId;
  label: string;
  note: string;
}

export const JOURNEY_STAGES: JourneyStageSpec[] = [
  {
    id: 'student',
    label: 'Friendly Schoolboy',
    shortLabel: 'Student',
    field: 'Foundation · Boards',
    note: 'Starts calm and ready in his crisp white shirt, orange tie, navy shorts, teal backpack, and rounded school shoes.',
    accentHex: '#3f8f7a',
    fallbackImage: '/images/mascot/student.jpg',
  },
  {
    id: 'doctor',
    label: 'Medical Doctor',
    shortLabel: 'Doctor',
    field: 'Medical · Health',
    note: 'Switches into a white clinical lab coat over teal scrubs with a draped stethoscope and orange ID badge.',
    accentHex: '#0f766e',
    fallbackImage: '/images/mascot/doctor.jpg',
  },
  {
    id: 'engineer',
    label: 'Chartered Engineer',
    shortLabel: 'Engineer',
    field: 'Engineering · Tech',
    note: 'Dresses in an orange safety hard hat, slate workwear with hi-vis trim, and a rolled architectural blueprint.',
    accentHex: '#ff4d00',
    fallbackImage: '/images/mascot/engineer.jpg',
  },
  {
    id: 'lawyer',
    label: 'Advocate & Lawyer',
    shortLabel: 'Lawyer',
    field: 'Law · Judiciary',
    note: 'Steps into a tailored black advocate coat with crisp twin white neck bands and a gold-trimmed law book.',
    accentHex: '#29446b',
    fallbackImage: '/images/mascot/lawyer.jpg',
  },
  {
    id: 'officer',
    label: 'Public Service Officer',
    shortLabel: 'Officer',
    field: 'Loksewa · Leadership',
    note: 'Wears a tailored charcoal formal suit, orange silk tie, pocket square, lapel pin, and leather briefcase.',
    accentHex: '#ff4d00',
    fallbackImage: '/images/mascot/officer.jpg',
  },
];

export const MASCOT_EMOTIONS: MascotEmotionSpec[] = [
  {
    id: 'joy',
    label: 'Joy',
    note: 'Bright beaming smile and lifted eyebrows celebrating every milestone and high mock score.',
    accentHex: '#ff4d00',
  },
  {
    id: 'proud',
    label: 'Proud',
    note: 'Warm confident smile and upright posture after staying consistent day after day.',
    accentHex: '#0f766e',
  },
  {
    id: 'focused',
    label: 'Focused',
    note: 'Calm concentration and determined eyebrows while working through tricky MCQs.',
    accentHex: '#29446b',
  },
];

export const MASCOT_MOVEMENTS: MascotMovementSpec[] = [
  {
    id: 'stand',
    label: 'Stand',
    note: 'Gentle breathing bob, slight head tilt, and natural blink every 3.6 seconds.',
  },
  {
    id: 'wave',
    label: 'Wave',
    note: 'Raises the right-side arm to greet visitors warmly while keeping his calm smile.',
  },
  {
    id: 'walk',
    label: 'Walk',
    note: 'Swings arms and legs in opposite pairs with a steady stride and light head bounce.',
  },
  {
    id: 'jump',
    label: 'Jump',
    note: 'Hops off the ground disc with gravity physics and both arms raised in celebration.',
  },
];

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _offset = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _targetBgColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

const JourneyMascot3D = memo(function JourneyMascot3D({
  stageIndex,
  hitNonce,
  jumpNonce = 0,
  movement = 'stand',
  emotionId = 'neutral',
  hairColor = 'brown',
  autoRotate = false,
  reducedMotion = false,
  onUserInteract,
}: {
  stageIndex: number;
  hitNonce: number;
  jumpNonce?: number;
  movement?: MascotMovementId;
  emotionId?: MascotEmotionId;
  hairColor?: MascotHairColor;
  autoRotate?: boolean;
  reducedMotion?: boolean;
  onUserInteract?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Refs keep WebGL lifecycle stable while props update live
  const careerRef = useRef<CareerId>(JOURNEY_STAGES[stageIndex]?.id ?? 'student');
  const movementRef = useRef<MascotMovementId>(movement);
  const emotionRef = useRef<MascotEmotionId>(emotionId);
  const hairRef = useRef<MascotHairColor>(hairColor);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const onUserInteractRef = useRef(onUserInteract);

  const jumpStateRef = useRef({ active: false, velocity: 0 });
  const hitPopRef = useRef(0);
  const applyAppearanceFnRef = useRef<(() => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    careerRef.current = JOURNEY_STAGES[stageIndex]?.id ?? 'student';
    applyAppearanceFnRef.current?.();
    requestRenderRef.current?.();
  }, [stageIndex]);

  useEffect(() => {
    movementRef.current = movement;
    if (movement === 'jump' && !reducedMotionRef.current && !jumpStateRef.current.active) {
      jumpStateRef.current.active = true;
      jumpStateRef.current.velocity = 4.8;
    }
    requestRenderRef.current?.();
  }, [movement]);

  useEffect(() => {
    if (jumpNonce > 0 && !reducedMotionRef.current && !jumpStateRef.current.active) {
      jumpStateRef.current.active = true;
      jumpStateRef.current.velocity = 4.8;
      requestRenderRef.current?.();
    }
  }, [jumpNonce]);

  useEffect(() => {
    emotionRef.current = emotionId;
    applyAppearanceFnRef.current?.();
    requestRenderRef.current?.();
  }, [emotionId]);

  useEffect(() => {
    hairRef.current = hairColor;
    applyAppearanceFnRef.current?.();
    requestRenderRef.current?.();
  }, [hairColor]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    requestRenderRef.current?.();
  }, [autoRotate]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    requestRenderRef.current?.();
  }, [reducedMotion]);

  useEffect(() => {
    onUserInteractRef.current = onUserInteract;
  }, [onUserInteract]);

  useEffect(() => {
    if (hitNonce > 0 && !reducedMotionRef.current) {
      hitPopRef.current = 1.0;
      requestRenderRef.current?.();
    }
  }, [hitNonce]);

  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.appendChild(renderer.domElement);

    // Scene & Camera (exact framing from attached SchoolboyMascot component)
    const initTheme = CAREER_THEMES[careerRef.current];
    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(initTheme.bgHex);
    scene.background = bgColor;
    const fog = new THREE.Fog(initTheme.bgHex, 14, 34);
    scene.fog = fog;

    // Subtle procedural studio environment for metallic props (stethoscope bell, badge, clasp)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initW = mount.clientWidth || 360;
    const initH = mount.clientHeight || 460;
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 100);
    camera.position.set(1.8, 2.0, 5.4);
    renderer.setSize(initW, initH, false);

    // OrbitControls — drag 360°, pinch/scroll zoom with responsive damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.12;
    controls.rotateSpeed = 0.9;
    controls.zoomSpeed = 0.95;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.target.set(0, 1.35, 0);
    controls.minDistance = 2.6;
    controls.maxDistance = 10.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.update();

    const onControlStart = () => {
      if (autoRotateRef.current) onUserInteractRef.current?.();
      if (!loopActive()) requestRender();
    };
    const onControlChange = () => {
      if (!loopActive()) requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Exact Lighting Rig from attached component
    const hemiLight = new THREE.HemisphereLight(0xfafcff, 0xdcebf2, 0.8);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(MASCOT_COLORS.keyLight, 0.55);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.6;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Build exact user-supplied schoolboy mascot body & shape
    const rig = buildSchoolboyMascot();
    scene.add(rig.parts.groundDisc);
    scene.add(rig.parts.contactShadow);
    scene.add(rig.parts.character);

    const syncAppearance = (instant = false) => {
      const theme = rig.applyCareer(careerRef.current);
      const snap = instant || reducedMotionRef.current;
      rig.applyHairColor(hairRef.current, snap);
      rig.applyEmotion(emotionRef.current, snap);
      _targetBgColor.setHex(theme.bgHex);
      if (snap) {
        bgColor.copy(_targetBgColor);
        fog.color.copy(_targetBgColor);
      }
    };
    syncAppearance(true);
    applyAppearanceFnRef.current = () => syncAppearance(false);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Responsive Resize
    const handleResize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(mount);

    // Arrow-key rotation when viewport is focused
    const rotateBy = (deltaAzimuth: number, deltaPolar: number) => {
      _offset.copy(camera.position).sub(controls.target);
      _spherical.setFromVector3(_offset);
      _spherical.theta += deltaAzimuth;
      _spherical.phi = THREE.MathUtils.clamp(
        _spherical.phi + deltaPolar,
        0.2,
        controls.maxPolarAngle
      );
      _offset.setFromSpherical(_spherical);
      camera.position.copy(controls.target).add(_offset);
      controls.update();
      onUserInteractRef.current?.();
      requestRender();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const step = THREE.MathUtils.degToRad(10);
      const vStep = THREE.MathUtils.degToRad(6);
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        rotateBy(step, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        rotateBy(-step, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        rotateBy(0, -vStep);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        rotateBy(0, vStep);
      }
    };
    container.addEventListener('keydown', handleKeyDown);

    // Visibility pause off-screen
    let inViewport = true;
    let disposed = false;
    let loopRafId = 0;
    let singleRafId = 0;
    let pollTimeoutId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let elapsed = 0;
    let lastNow = performance.now();
    let blinkTimer = 1.4;
    let jumpSquash = 0;
    let walkBlend = 0;
    let wasAirborne = false;

    const loopActive = () => !disposed && inViewport && !reducedMotionRef.current;

    const io = new IntersectionObserver(
      entries => {
        inViewport = entries.some(entry => entry.isIntersecting);
        if (loopActive()) scheduleLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            pollTimeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            pollTimeoutId = window.setTimeout(cb, 80);
          }
        };
        pollTimeoutId = window.setTimeout(poll, 5);
      } else {
        pollTimeoutId = window.setTimeout(cb, 80);
      }
    }

    const applyPose = (dt: number) => {
      const { character, headGroup, leftArm, rightArm, leftLeg, rightLeg, eyeMeshes, contactShadow } =
        rig.parts;
      const move = movementRef.current;
      const em = emotionRef.current;
      const rm = reducedMotionRef.current;

      // Smooth frame-rate-independent background/fog crossfade
      const activeTheme = CAREER_THEMES[careerRef.current];
      _targetBgColor.setHex(activeTheme.bgHex);
      if (rm) {
        bgColor.copy(_targetBgColor);
        fog.color.copy(_targetBgColor);
        rig.updateAppearance(dt, true);
      } else {
        bgColor.lerp(_targetBgColor, 1 - Math.exp(-7 * dt));
        fog.color.copy(bgColor);
        rig.updateAppearance(dt, false);
      }

      if (rm) {
        character.position.y = 0;
        character.scale.set(1, 1, 1);
        headGroup.position.y = 2.2;
        headGroup.rotation.set(0, 0, 0);
        leftArm.rotation.set(0, 0, -0.08);
        rightArm.rotation.set(0, 0, 0.08);
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        eyeMeshes.forEach(e => {
          e.scale.y = 1.05;
        });
        contactShadow.scale.set(1, 1, 1);
        (contactShadow.material as THREE.MeshBasicMaterial).opacity = 1;
        return;
      }

      elapsed += dt;

      if (autoRotateRef.current) {
        character.rotation.y += 0.85 * dt;
      }

      // Soft pop bounce on career change + elastic landing squash on jump
      if (hitPopRef.current > 0) {
        hitPopRef.current = Math.max(0, hitPopRef.current - dt * 2.8);
      }
      jumpSquash = THREE.MathUtils.damp(jumpSquash, 0, 14, dt);
      const popScale = 1 + Math.sin(hitPopRef.current * Math.PI) * 0.05 + jumpSquash;
      const invXZ = 1 / Math.sqrt(Math.max(0.75, popScale));
      character.scale.set(invXZ, popScale, invXZ);

      // Subtle head attitude by emotion
      const emHeadX = em === 'proud' ? -0.07 : em === 'focused' ? 0.07 : em === 'joy' ? -0.04 : 0;

      // Smooth damped pose targets across all movements (zero hard snaps)
      const js = jumpStateRef.current;
      walkBlend = THREE.MathUtils.damp(walkBlend, move === 'walk' && !js.active ? 1 : 0, 12, dt);

      if (js.active) {
        wasAirborne = true;
        character.position.y += js.velocity * dt;
        js.velocity -= 13.5 * dt;
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -2.4, 14, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 2.4, 14, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 12, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0, 12, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.14, 10, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.14, 10, dt);
        headGroup.position.y = THREE.MathUtils.damp(headGroup.position.y, 2.22, 12, dt);
        headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, 0, 10, dt);
        headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, emHeadX - 0.05, 10, dt);
        if (character.position.y <= 0) {
          character.position.y = 0;
          if (wasAirborne) {
            jumpSquash = -0.075;
            wasAirborne = false;
          }
          if (move === 'jump') {
            js.velocity = 4.6;
          } else {
            js.velocity = 0;
            js.active = false;
          }
        }
      } else if (move === 'stand') {
        const targetHeadY = 2.2 + Math.sin(elapsed * 2.2) * 0.018;
        headGroup.position.y = THREE.MathUtils.damp(headGroup.position.y, targetHeadY, 12, dt);
        headGroup.rotation.z = THREE.MathUtils.damp(
          headGroup.rotation.z,
          Math.sin(elapsed * 1.1) * 0.035,
          10,
          dt
        );
        headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, emHeadX, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 12, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.08, 12, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0, 12, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.08, 12, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, dt);
      } else if (move === 'wave') {
        const targetWaveZ = 2.55 + Math.sin(elapsed * 7.5) * 0.25;
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, targetWaveZ, 16, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.15, 12, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 12, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.08, 12, dt);
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, dt);
        headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, -0.06, 12, dt);
        headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, emHeadX, 12, dt);
        headGroup.position.y = THREE.MathUtils.damp(
          headGroup.position.y,
          2.2 + Math.sin(elapsed * 3.0) * 0.015,
          12,
          dt
        );
      } else if (move === 'walk') {
        const spd = 7.5;
        const swing = Math.sin(elapsed * spd) * walkBlend;
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, swing * 0.48, 18, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -swing * 0.48, 18, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -swing * 0.42, 18, dt);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, -0.08, 12, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, swing * 0.42, 18, dt);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0.08, 12, dt);
        headGroup.position.y = THREE.MathUtils.damp(
          headGroup.position.y,
          2.2 + Math.abs(swing) * 0.035,
          18,
          dt
        );
        headGroup.rotation.z = THREE.MathUtils.damp(
          headGroup.rotation.z,
          Math.sin(elapsed * spd * 0.5) * 0.03 * walkBlend,
          16,
          dt
        );
        headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, emHeadX, 12, dt);
      } else if (move === 'jump') {
        js.active = true;
        js.velocity = 4.8;
      }

      // Ground contact shadow softens as he hops up
      const airFactor = THREE.MathUtils.clamp(character.position.y / 0.85, 0, 1);
      const sScale = 1 - airFactor * 0.4;
      contactShadow.scale.set(sScale, sScale, 1);
      (contactShadow.material as THREE.MeshBasicMaterial).opacity = 1 - airFactor * 0.6;

      // Exact blink cycle every 3.6 seconds
      blinkTimer += dt;
      if (blinkTimer >= 3.6) {
        const p = blinkTimer - 3.6;
        if (p < 0.14) {
          const sY = Math.max(0.1, Math.abs(Math.cos((p / 0.14) * Math.PI)));
          eyeMeshes.forEach(e => {
            e.scale.y = sY * 1.05;
          });
        } else {
          eyeMeshes.forEach(e => {
            e.scale.y = 1.05;
          });
          blinkTimer = 0;
        }
      }
    };

    function requestRender() {
      // Never spawn a second overlapping rAF while the continuous tick loop is running
      if (disposed || loopActive()) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      singleRafId = requestAnimationFrame(() => {
        singleRafId = 0;
        if (disposed) return;
        renderDirty = false;
        controls.update();
        applyPose(0.016);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed && !loopActive()) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    const tick = () => {
      loopRafId = 0;
      if (!loopActive()) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      controls.update();
      applyPose(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else loopRafId = requestAnimationFrame(tick);
    };

    const scheduleLoop = () => {
      if (!loopActive()) return;
      if (!loopRafId && !pollTimeoutId) {
        lastNow = performance.now();
        loopRafId = requestAnimationFrame(tick);
      }
    };

    if (reducedMotionRef.current) {
      applyPose(0.016);
      requestRender();
    } else {
      scheduleLoop();
    }

    return () => {
      disposed = true;
      applyAppearanceFnRef.current = null;
      requestRenderRef.current = null;
      cancelAnimationFrame(loopRafId);
      cancelAnimationFrame(singleRafId);
      clearTimeout(pollTimeoutId);
      resizeObs.disconnect();
      io.disconnect();
      container.removeEventListener('keydown', handleKeyDown);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      rig.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeStage = JOURNEY_STAGES[stageIndex] ?? JOURNEY_STAGES[0];
  const ariaDesc =
    `Interactive 3D schoolboy mascot wearing the ${activeStage.label} getup with ${hairColor} hair, ` +
    `in the ${movement} pose with a ${emotionId} expression. ` +
    `Drag to rotate 360 degrees, pinch or scroll to zoom, or use the arrow keys to turn.`;

  return (
    <div
      ref={containerRef}
      className="lp-mascot-stage lp-mascot-3d-shell"
      tabIndex={0}
      role="img"
      aria-label={ariaDesc}
    >
      {webglFailed ? (
        <img
          src={activeStage.fallbackImage}
          alt={`Schoolboy mascot dressed as ${activeStage.label}`}
          className="lp-mascot-fallback-img"
          draggable={false}
        />
      ) : (
        <div ref={mountRef} className="lp-mascot-canvas-mount" />
      )}
    </div>
  );
});

export default JourneyMascot3D;
