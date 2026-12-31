import React, { useEffect, useRef, useState } from 'react';

/**
 * Editable Design Specification Constants
 * Change any hex color here to restyle the mascot across your entire site.
 */
export const MASCOT_COLORS = {
  skin: 0xF0BD94,
  hairBrown: 0x2D1F1A,
  hairBlack: 0x141313,
  eyes: 0x241A17,
  shirt: 0xFAFCFF,
  navy: 0x29446B,
  tie: 0xC2414B,
  backpack: 0x3F8F7A,
  shoes: 0x1D2026,
  groundDisc: 0xA9CFA0,
  keyLight: 0xFFF1DD,
};

const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const ORBIT_CDN = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

/**
 * SchoolboyMascot — Reusable 3D Mascot Component for Google AI Studio & React Websites
 *
 * Props:
 * - pose: 'stand' | 'wave' | 'walk' | 'jump' (default: 'stand')
 * - hairColor: 'brown' | 'black' (default: 'brown')
 * - autoRotate: boolean (default: false)
 * - enableZoom: boolean (default: false — keep false for corner/embedded widgets so page scrolls normally)
 * - showControls: boolean (default: true — set false for a clean corner mascot)
 * - backgroundColor: string (default: 'transparent')
 * - className: string (default: 'w-full h-[460px]')
 */
export function SchoolboyMascot({
  pose: initialPose = 'stand',
  hairColor: initialHair = 'brown',
  autoRotate: initialAutoRotate = false,
  enableZoom = false,
  showControls = true,
  backgroundColor = 'transparent',
  className = 'w-full h-[460px]',
}) {
  const containerRef = useRef(null);
  const stateRef = useRef({
    pose: initialPose,
    hairColor: initialHair,
    autoRotate: initialAutoRotate,
    isJumping: false,
    jumpVelocity: 0,
  });

  const [pose, setPose] = useState(initialPose);
  const [hairColor, setHairColor] = useState(initialHair);
  const [autoRotate, setAutoRotate] = useState(initialAutoRotate);
  const [ready, setReady] = useState(false);

  const matHairRef = useRef(null);

  // Sync external prop changes into live 3D scene
  useEffect(() => {
    setPose(initialPose);
    stateRef.current.pose = initialPose;
    if (initialPose === 'jump') triggerJump();
  }, [initialPose]);

  useEffect(() => {
    setHairColor(initialHair);
    stateRef.current.hairColor = initialHair;
    if (matHairRef.current) {
      matHairRef.current.color.setHex(
        initialHair === 'black' ? MASCOT_COLORS.hairBlack : MASCOT_COLORS.hairBrown
      );
    }
  }, [initialHair]);

  useEffect(() => {
    setAutoRotate(initialAutoRotate);
    stateRef.current.autoRotate = initialAutoRotate;
  }, [initialAutoRotate]);

  const triggerJump = () => {
    if (!stateRef.current.isJumping) {
      stateRef.current.isJumping = true;
      stateRef.current.jumpVelocity = 4.8;
    }
  };

  useEffect(() => {
    let mounted = true;
    let animationFrameId;
    let renderer;
    let resizeObserver;

    async function setup() {
      try {
        await loadScript(THREE_CDN);
        await loadScript(ORBIT_CDN);
      } catch (err) {
        console.error('Failed to load Three.js:', err);
        return;
      }

      if (!mounted || !containerRef.current || !window.THREE) return;
      const THREE = window.THREE;
      const container = containerRef.current;

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Scene & Camera
      const scene = new THREE.Scene();
      const width = container.clientWidth || 360;
      const height = container.clientHeight || 460;

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      camera.position.set(1.8, 2.0, 5.4);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // OrbitControls
      const controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.enableZoom = enableZoom;
      controls.target.set(0, 1.35, 0);
      controls.minDistance = 2.6;
      controls.maxDistance = 10.0;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;

      // Lighting
      const hemiLight = new THREE.HemisphereLight(0xFAFCFF, 0xDCEBF2, 0.8);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(MASCOT_COLORS.keyLight, 0.55);
      keyLight.position.set(4, 6, 4);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      scene.add(keyLight);

      // Matte material helper
      const mat = (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.75,
          metalness: 0.0,
        });

      const matSkin = mat(MASCOT_COLORS.skin);
      const matHair = mat(
        stateRef.current.hairColor === 'black'
          ? MASCOT_COLORS.hairBlack
          : MASCOT_COLORS.hairBrown
      );
      matHairRef.current = matHair;

      const matEyes = mat(MASCOT_COLORS.eyes);
      const matShirt = mat(MASCOT_COLORS.shirt);
      const matNavy = mat(MASCOT_COLORS.navy);
      const matTie = mat(MASCOT_COLORS.tie);
      const matBackpack = mat(MASCOT_COLORS.backpack);
      const matShoes = mat(MASCOT_COLORS.shoes);

      // Ground Disc
      const groundDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.05, 0.04, 48),
        mat(MASCOT_COLORS.groundDisc)
      );
      groundDisc.position.y = -0.02;
      groundDisc.receiveShadow = true;
      scene.add(groundDisc);

      // Character Root
      const character = new THREE.Group();
      scene.add(character);

      // Torso
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.75, 28), matShirt);
      torso.position.y = 1.325;
      torso.castShadow = true;
      character.add(torso);

      const waistTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.385, 0.08, 28), matNavy);
      waistTrim.position.y = 0.98;
      waistTrim.castShadow = true;
      character.add(waistTrim);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.12, 24), matShirt);
      collar.position.set(0, 1.70, 0.01);
      character.add(collar);

      // Tie
      const tieKnot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), matTie);
      tieKnot.position.set(0, 1.66, 0.28);
      character.add(tieKnot);

      const tieBlade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 4), matTie);
      tieBlade.position.set(0, 1.49, 0.325);
      tieBlade.rotation.y = Math.PI / 4;
      tieBlade.rotation.x = Math.PI + 0.1;
      tieBlade.scale.set(1.0, 1.0, 0.35);
      character.add(tieBlade);

      // Backpack
      const bagGroup = new THREE.Group();
      bagGroup.position.set(0, 1.36, -0.39);
      character.add(bagGroup);

      const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.22), matBackpack);
      bagBody.castShadow = true;
      bagGroup.add(bagBody);

      const bagTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 16), matBackpack);
      bagTop.rotation.z = Math.PI / 2;
      bagTop.position.set(0, 0.27, 0);
      bagTop.castShadow = true;
      bagGroup.add(bagTop);

      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.08), matNavy);
      pocket.position.set(0, -0.10, -0.13);
      pocket.castShadow = true;
      bagGroup.add(pocket);

      [-0.22, 0.22].forEach((xPos) => {
        const strap = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.042, 10, 20, Math.PI * 1.15),
          matBackpack
        );
        strap.position.set(xPos, 1.48, -0.05);
        strap.rotation.y = Math.PI / 2;
        strap.rotation.z = -0.18;
        strap.scale.set(1.18, 1.0, 0.8);
        strap.castShadow = true;
        character.add(strap);
      });

      // Head & Smooth Hair Cap (No handle/tuft)
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 2.2, 0);
      character.add(headGroup);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.18, 16), matSkin);
      neck.position.y = -0.45;
      headGroup.add(neck);

      const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 32), matSkin);
      headMesh.castShadow = true;
      headGroup.add(headMesh);

      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.482, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matHair
      );
      hairCap.position.set(0, 0.04, -0.02);
      hairCap.rotation.x = -0.35;
      hairCap.castShadow = true;
      headGroup.add(hairCap);

      [-0.45, 0.45].forEach((xPos) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), matSkin);
        ear.position.set(xPos, -0.02, -0.02);
        ear.scale.set(0.55, 1.0, 0.8);
        ear.castShadow = true;
        headGroup.add(ear);
      });

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 14), matSkin);
      nose.position.set(0, -0.04, 0.45);
      headGroup.add(nose);

      const eyeMeshes = [];
      [-0.16, 0.16].forEach((xPos) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 18), matEyes);
        eye.position.set(xPos, 0.04, 0.405);
        eye.scale.set(1.0, 1.05, 0.55);
        headGroup.add(eye);
        eyeMeshes.push(eye);

        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.02), matHair);
        brow.position.set(xPos, 0.165, 0.41);
        brow.rotation.z = xPos < 0 ? 0.1 : -0.1;
        headGroup.add(brow);
      });

      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.014, 10, 20, Math.PI),
        matEyes
      );
      smile.position.set(0, -0.12, 0.425);
      smile.rotation.z = Math.PI;
      smile.rotation.x = 0.25;
      headGroup.add(smile);

      // Arms
      function createArm(xPos) {
        const armGroup = new THREE.Group();
        armGroup.position.set(xPos, 1.65, 0);

        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 16), matShirt);
        shoulder.castShadow = true;
        armGroup.add(shoulder);

        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.22, 16), matShirt);
        sleeve.position.y = -0.11;
        sleeve.castShadow = true;
        armGroup.add(sleeve);

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.34, 16), matSkin);
        forearm.position.y = -0.37;
        forearm.castShadow = true;
        armGroup.add(forearm);

        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), matSkin);
        hand.position.y = -0.57;
        hand.castShadow = true;
        armGroup.add(hand);

        return armGroup;
      }

      const leftArm = createArm(-0.37);
      const rightArm = createArm(0.37);
      character.add(leftArm);
      character.add(rightArm);

      // Legs
      function createLeg(xPos) {
        const legGroup = new THREE.Group();
        legGroup.position.set(xPos, 0.95, 0);

        const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.30, 18), matNavy);
        shorts.position.y = -0.15;
        shorts.castShadow = true;
        legGroup.add(shorts);

        const skinLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.30, 16), matSkin);
        skinLeg.position.y = -0.45;
        skinLeg.castShadow = true;
        legGroup.add(skinLeg);

        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.092, 0.22, 16), matShirt);
        sock.position.y = -0.71;
        sock.castShadow = true;
        legGroup.add(sock);

        const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 16), matShoes);
        shoe.position.set(0, -0.87, 0.06);
        shoe.scale.set(0.95, 0.65, 1.45);
        shoe.castShadow = true;
        legGroup.add(shoe);

        return legGroup;
      }

      const leftLeg = createLeg(-0.16);
      const rightLeg = createLeg(0.16);
      character.add(leftLeg);
      character.add(rightLeg);

      // Responsive Resize
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          const h = entry.contentRect.height;
          if (w > 0 && h > 0) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          }
        }
      });
      resizeObserver.observe(container);

      // Animation Loop
      const clock = new THREE.Clock();
      let blinkTimer = 0;

      function animate() {
        animationFrameId = requestAnimationFrame(animate);
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const st = stateRef.current;

        if (!prefersReducedMotion) {
          if (st.autoRotate) character.rotation.y += 0.85 * delta;

          if (st.isJumping) {
            character.position.y += st.jumpVelocity * delta;
            st.jumpVelocity -= 13.5 * delta;
            leftArm.rotation.z = -2.4;
            rightArm.rotation.z = 2.4;
            if (character.position.y <= 0) {
              character.position.y = 0;
              st.isJumping = false;
              st.jumpVelocity = 0;
            }
          } else if (st.pose === 'stand') {
            headGroup.position.y = 2.2 + Math.sin(elapsed * 2.2) * 0.018;
            headGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.035;
            leftArm.rotation.set(0, 0, -0.08);
            rightArm.rotation.set(0, 0, 0.08);
            leftLeg.rotation.x = 0;
            rightLeg.rotation.x = 0;
          } else if (st.pose === 'wave') {
            rightArm.rotation.z = 2.55 + Math.sin(elapsed * 7.5) * 0.25;
            rightArm.rotation.x = -0.15;
            leftArm.rotation.set(0, 0, -0.08);
            leftLeg.rotation.x = 0;
            rightLeg.rotation.x = 0;
            headGroup.rotation.z = -0.06;
            headGroup.position.y = 2.2 + Math.sin(elapsed * 3.0) * 0.015;
          } else if (st.pose === 'walk') {
            const spd = 7.5;
            leftLeg.rotation.x = Math.sin(elapsed * spd) * 0.48;
            rightLeg.rotation.x = -Math.sin(elapsed * spd) * 0.48;
            leftArm.rotation.set(-Math.sin(elapsed * spd) * 0.42, 0, -0.08);
            rightArm.rotation.set(Math.sin(elapsed * spd) * 0.42, 0, 0.08);
            headGroup.position.y = 2.2 + Math.abs(Math.sin(elapsed * spd)) * 0.035;
            headGroup.rotation.z = Math.sin(elapsed * spd * 0.5) * 0.03;
          }

          blinkTimer += delta;
          if (blinkTimer >= 3.6) {
            const p = blinkTimer - 3.6;
            if (p < 0.14) {
              const sY = Math.max(0.1, Math.abs(Math.cos((p / 0.14) * Math.PI)));
              eyeMeshes.forEach((e) => (e.scale.y = sY * 1.05));
            } else {
              eyeMeshes.forEach((e) => (e.scale.y = 1.05));
              blinkTimer = 0;
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);
      }

      setReady(true);
      animate();
    }

    setup();

    return () => {
      mounted = false;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (resizeObserver) resizeObserver.disconnect();
      if (renderer) renderer.dispose();
    };
  }, [enableZoom]);

  const handlePoseChange = (nextPose) => {
    setPose(nextPose);
    stateRef.current.pose = nextPose;
    if (nextPose === 'jump') triggerJump();
  };

  const handleHairChange = (nextColor) => {
    setHairColor(nextColor);
    stateRef.current.hairColor = nextColor;
    if (matHairRef.current) {
      matHairRef.current.color.setHex(
        nextColor === 'black' ? MASCOT_COLORS.hairBlack : MASCOT_COLORS.hairBrown
      );
    }
  };

  const handleToggleRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    stateRef.current.autoRotate = next;
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl ${className}`}
      style={{ backgroundColor }}
    >
      <div
        ref={containerRef}
        className="w-full h-full touch-none"
        role="img"
        aria-label="Interactive 3D schoolboy mascot wearing a white short-sleeve shirt, red tie, navy shorts, teal backpack, white socks, and dark shoes."
      />

      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center text-sm opacity-70 pointer-events-none">
          Loading 3D mascot...
        </div>
      )}

      {showControls && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-wrap justify-center gap-1.5 px-3 py-2 rounded-2xl bg-white/75 dark:bg-slate-900/75 backdrop-blur-md border border-slate-900/10 dark:border-white/15 shadow-lg w-[92%] max-w-md">
          {['stand', 'wave', 'walk', 'jump'].map((p) => (
            <button
              key={p}
              onClick={() => handlePoseChange(p)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                pose === p
                  ? 'bg-[#29446B] text-white'
                  : 'text-slate-800 dark:text-slate-100 hover:bg-black/5'
              }`}
            >
              {p}
            </button>
          ))}
          <button
            onClick={handleToggleRotate}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border border-current/20 ${
              autoRotate
                ? 'bg-[#3F8F7A] text-white border-transparent'
                : 'text-slate-800 dark:text-slate-100 hover:bg-black/5'
            }`}
          >
            Spin
          </button>
          <button
            onClick={() => handleHairChange(hairColor === 'brown' ? 'black' : 'brown')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-black/5 transition cursor-pointer border border-current/20"
          >
            Hair: {hairColor === 'brown' ? 'Brown' : 'Black'}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Default export with a quick demo wrapper so Google AI Studio previews it immediately.
 */
export default function App() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#DCEBF2] dark:bg-[#18242F] text-[#18242F] dark:text-[#FAFCFF]">
      <div className="w-full max-w-md text-center mb-4">
        <h1 className="text-xl font-bold">Schoolboy Mascot</h1>
        <p className="text-xs opacity-75">
          Reusable 3D React component — drag to rotate 360°
        </p>
      </div>
      <SchoolboyMascot
        pose="stand"
        hairColor="brown"
        autoRotate={false}
        enableZoom={true}
        showControls={true}
        className="w-full max-w-md h-[480px] shadow-xl bg-white/30 dark:bg-black/20"
      />
    </div>
  );
}