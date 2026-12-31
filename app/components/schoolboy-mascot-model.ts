import * as THREE from 'three';

export type CareerId = 'student' | 'doctor' | 'engineer' | 'lawyer' | 'officer';
export type MascotEmotionId = 'neutral' | 'joy' | 'proud' | 'focused';
export type MascotMovementId = 'stand' | 'wave' | 'walk' | 'jump';
export type MascotHairColor = 'brown' | 'black';

/**
 * Editable Design Specification Constants (exact palette from reusable schoolboy mascot)
 */
export const MASCOT_COLORS = {
  skin: 0xf0bd94,
  hairBrown: 0x2d1f1a,
  hairBlack: 0x141313,
  eyes: 0x241a17,
  shirt: 0xfafcff,
  navy: 0x29446b,
  tieClassic: 0xc2414b,
  backpack: 0x3f8f7a,
  shoes: 0x1d2026,
  groundDisc: 0xa9cfa0,
  keyLight: 0xfff1dd,
  // Site accent & career wardrobe colors
  brandOrange: 0xff4d00,
  scrubs: 0x0f766e,
  steel: 0xc9d2db,
  engineerCoat: 0x334155,
  lawyerBlack: 0x1e242c,
  gold: 0xd4a441,
  officerSuit: 0x2b3440,
  leather: 0x5c3a21,
  paper: 0xf8fafc,
  blueprint: 0x2563eb,
} as const;

export interface CareerTheme {
  bgHex: number;
  discHex: number;
  torsoHex: number;
  waistHex: number;
  collarHex: number;
  tieHex: number;
  sleeveHex: number;
  shortsHex: number;
  sockHex: number;
  skinLegHex: number;
  shoeHex: number;
  showBackpack: boolean;
  showTie: boolean;
}

export const CAREER_THEMES: Record<CareerId, CareerTheme> = {
  student: {
    bgHex: 0xe8f1f6,
    discHex: MASCOT_COLORS.groundDisc,
    torsoHex: MASCOT_COLORS.shirt,
    waistHex: MASCOT_COLORS.navy,
    collarHex: MASCOT_COLORS.shirt,
    tieHex: MASCOT_COLORS.brandOrange,
    sleeveHex: MASCOT_COLORS.shirt,
    shortsHex: MASCOT_COLORS.navy,
    sockHex: MASCOT_COLORS.shirt,
    skinLegHex: MASCOT_COLORS.skin,
    shoeHex: MASCOT_COLORS.shoes,
    showBackpack: true,
    showTie: true,
  },
  doctor: {
    bgHex: 0xe6f4f2,
    discHex: 0xb5dfd7,
    torsoHex: MASCOT_COLORS.scrubs,
    waistHex: MASCOT_COLORS.scrubs,
    collarHex: MASCOT_COLORS.shirt,
    tieHex: MASCOT_COLORS.brandOrange,
    sleeveHex: MASCOT_COLORS.shirt,
    shortsHex: MASCOT_COLORS.scrubs,
    sockHex: MASCOT_COLORS.scrubs,
    skinLegHex: MASCOT_COLORS.scrubs,
    shoeHex: MASCOT_COLORS.shoes,
    showBackpack: false,
    showTie: false,
  },
  engineer: {
    bgHex: 0xfdf2eb,
    discHex: 0xebd3c4,
    torsoHex: MASCOT_COLORS.engineerCoat,
    waistHex: MASCOT_COLORS.engineerCoat,
    collarHex: MASCOT_COLORS.shirt,
    tieHex: MASCOT_COLORS.brandOrange,
    sleeveHex: MASCOT_COLORS.engineerCoat,
    shortsHex: MASCOT_COLORS.engineerCoat,
    sockHex: MASCOT_COLORS.engineerCoat,
    skinLegHex: MASCOT_COLORS.engineerCoat,
    shoeHex: 0x3b2f2a,
    showBackpack: false,
    showTie: false,
  },
  lawyer: {
    bgHex: 0xeef1f5,
    discHex: 0xc9d2dc,
    torsoHex: MASCOT_COLORS.lawyerBlack,
    waistHex: MASCOT_COLORS.lawyerBlack,
    collarHex: MASCOT_COLORS.shirt,
    tieHex: MASCOT_COLORS.shirt,
    sleeveHex: MASCOT_COLORS.lawyerBlack,
    shortsHex: MASCOT_COLORS.lawyerBlack,
    sockHex: MASCOT_COLORS.lawyerBlack,
    skinLegHex: MASCOT_COLORS.lawyerBlack,
    shoeHex: 0x16191e,
    showBackpack: false,
    showTie: false,
  },
  officer: {
    bgHex: 0xfaf3ee,
    discHex: 0xebd7c8,
    torsoHex: MASCOT_COLORS.officerSuit,
    waistHex: MASCOT_COLORS.officerSuit,
    collarHex: MASCOT_COLORS.shirt,
    tieHex: MASCOT_COLORS.brandOrange,
    sleeveHex: MASCOT_COLORS.officerSuit,
    shortsHex: MASCOT_COLORS.officerSuit,
    sockHex: MASCOT_COLORS.officerSuit,
    skinLegHex: MASCOT_COLORS.officerSuit,
    shoeHex: 0x1b1d22,
    showBackpack: false,
    showTie: true,
  },
};

export interface SchoolboyParts {
  groundDisc: THREE.Mesh;
  contactShadow: THREE.Mesh;
  character: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;   // -0.37 side (viewer's left)
  rightArm: THREE.Group;  // +0.37 side (viewer's right — waves!)
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  eyeMeshes: THREE.Mesh[];
  browMeshes: THREE.Mesh[];
  smileCalm: THREE.Mesh;
  smileJoy: THREE.Mesh;
  smileFocused: THREE.Mesh;
  bagGroup: THREE.Group;
  straps: THREE.Mesh[];
  tieGroup: THREE.Group;
}

export interface SchoolboyRig {
  parts: SchoolboyParts;
  applyCareer: (career: CareerId) => CareerTheme;
  applyHairColor: (hair: MascotHairColor, instant?: boolean) => void;
  applyEmotion: (emotion: MascotEmotionId, instant?: boolean) => void;
  updateAppearance: (dt: number, instant?: boolean) => void;
  dispose: () => void;
}

function makeMat(hex: number, roughness = 0.75, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
  });
}

/**
 * Builds the exact schoolboy body, smooth hair cap (no tuft), proportions,
 * rounded shoes, curved torus backpack straps, and ground disc from the
 * user's reusable mascot component — keeping the body/shape untouched while
 * allowing swappable career getups and dynamic color theming per stage.
 */
export function buildSchoolboyMascot(): SchoolboyRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Core editable mascot materials (matte roughness 0.75, zero textures)
  const matSkin = mat(makeMat(MASCOT_COLORS.skin, 0.75));
  const matHair = mat(makeMat(MASCOT_COLORS.hairBrown, 0.75));
  const matEyes = mat(makeMat(MASCOT_COLORS.eyes, 0.75));
  const matTorso = mat(makeMat(MASCOT_COLORS.shirt, 0.75));
  const matWaist = mat(makeMat(MASCOT_COLORS.navy, 0.75));
  const matCollar = mat(makeMat(MASCOT_COLORS.shirt, 0.75));
  const matTie = mat(makeMat(MASCOT_COLORS.brandOrange, 0.75));
  const matSleeve = mat(makeMat(MASCOT_COLORS.shirt, 0.75));
  const matShorts = mat(makeMat(MASCOT_COLORS.navy, 0.75));
  const matSkinLeg = mat(makeMat(MASCOT_COLORS.skin, 0.75));
  const matSock = mat(makeMat(MASCOT_COLORS.shirt, 0.75));
  const matShoes = mat(makeMat(MASCOT_COLORS.shoes, 0.75));
  const matBackpack = mat(makeMat(MASCOT_COLORS.backpack, 0.75));
  const matNavyFixed = mat(makeMat(MASCOT_COLORS.navy, 0.75));
  const matDisc = mat(makeMat(MASCOT_COLORS.groundDisc, 0.75));

  // Career accent prop materials
  const matShirtWhite = mat(makeMat(MASCOT_COLORS.shirt, 0.75));
  const matOrange = mat(makeMat(MASCOT_COLORS.brandOrange, 0.6));
  const matHardHat = mat(makeMat(MASCOT_COLORS.brandOrange, 0.42, 0.04));
  const matEngineerCoat = mat(makeMat(MASCOT_COLORS.engineerCoat, 0.75));
  const matLawyerBlack = mat(makeMat(MASCOT_COLORS.lawyerBlack, 0.76));
  const matOfficerSuit = mat(makeMat(MASCOT_COLORS.officerSuit, 0.76));
  const matLeather = mat(makeMat(MASCOT_COLORS.leather, 0.65));
  const matPaper = mat(makeMat(MASCOT_COLORS.paper, 0.75));
  const matBlueprint = mat(makeMat(MASCOT_COLORS.blueprint, 0.72));
  const matSteel = mat(new THREE.MeshStandardMaterial({ color: MASCOT_COLORS.steel, roughness: 0.25, metalness: 0.88 }));
  const matGold = mat(new THREE.MeshStandardMaterial({ color: MASCOT_COLORS.gold, roughness: 0.3, metalness: 0.85 }));

  // --- Ground Disc (exact spec: r = 1.05, h = 0.04, y = -0.02) ---
  const groundDisc = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(1.05, 1.05, 0.04, 48)),
    matDisc
  );
  groundDisc.position.y = -0.02;
  groundDisc.receiveShadow = true;

  // Soft contact shadow directly on disc surface (scales softly when jumping)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, 'rgba(20, 28, 34, 0.26)');
    grad.addColorStop(0.55, 'rgba(20, 28, 34, 0.10)');
    grad.addColorStop(1, 'rgba(20, 28, 34, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(shadowTex);
  const contactShadow = new THREE.Mesh(
    geo(new THREE.PlaneGeometry(1.3, 1.1)),
    mat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;

  // --- Character Root (exact shape & coordinates preserved) ---
  const character = new THREE.Group();
  character.name = 'SchoolboyCharacter';

  // Torso (exact CylinderGeometry(0.30, 0.38, 0.75, 28) at y = 1.325)
  const torso = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.3, 0.38, 0.75, 28)), matTorso);
  torso.position.y = 1.325;
  torso.castShadow = true;
  torso.receiveShadow = true;
  character.add(torso);

  const waistTrim = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.375, 0.385, 0.08, 28)), matWaist);
  waistTrim.position.y = 0.98;
  waistTrim.castShadow = true;
  character.add(waistTrim);

  const collar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.18, 0.27, 0.12, 24)), matCollar);
  collar.position.set(0, 1.7, 0.01);
  character.add(collar);

  // Tie (exact knot sphere + tapered 4-sided blade)
  const tieGroup = new THREE.Group();
  const tieKnot = new THREE.Mesh(geo(new THREE.SphereGeometry(0.048, 12, 12)), matTie);
  tieKnot.position.set(0, 1.66, 0.28);
  tieGroup.add(tieKnot);

  const tieBlade = new THREE.Mesh(geo(new THREE.ConeGeometry(0.06, 0.32, 4)), matTie);
  tieBlade.position.set(0, 1.49, 0.325);
  tieBlade.rotation.y = Math.PI / 4;
  tieBlade.rotation.x = Math.PI + 0.1;
  tieBlade.scale.set(1.0, 1.0, 0.35);
  tieGroup.add(tieBlade);
  character.add(tieGroup);

  // Backpack (exact box, top cylinder, front pocket, and curved torus straps!)
  const bagGroup = new THREE.Group();
  bagGroup.position.set(0, 1.36, -0.39);
  character.add(bagGroup);

  const bagBody = new THREE.Mesh(geo(new THREE.BoxGeometry(0.48, 0.55, 0.22)), matBackpack);
  bagBody.castShadow = true;
  bagGroup.add(bagBody);

  const bagTop = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 16)), matBackpack);
  bagTop.rotation.z = Math.PI / 2;
  bagTop.position.set(0, 0.27, 0);
  bagTop.castShadow = true;
  bagGroup.add(bagTop);

  const pocket = new THREE.Mesh(geo(new THREE.BoxGeometry(0.36, 0.24, 0.08)), matNavyFixed);
  pocket.position.set(0, -0.1, -0.13);
  pocket.castShadow = true;
  bagGroup.add(pocket);

  const strapGeo = geo(new THREE.TorusGeometry(0.24, 0.042, 10, 20, Math.PI * 1.15));
  const straps: THREE.Mesh[] = [];
  [-0.22, 0.22].forEach(xPos => {
    const strap = new THREE.Mesh(strapGeo, matBackpack);
    strap.position.set(xPos, 1.48, -0.05);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.18;
    strap.scale.set(1.18, 1.0, 0.8);
    strap.castShadow = true;
    character.add(strap);
    straps.push(strap);
  });

  // Head & Smooth Hair Cap (exact — NO tufts/handle!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.2, 0);
  character.add(headGroup);

  const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 16)), matSkin);
  neck.position.y = -0.45;
  headGroup.add(neck);

  const headMesh = new THREE.Mesh(geo(new THREE.SphereGeometry(0.46, 32, 32)), matSkin);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  const hairCap = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.482, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    matHair
  );
  hairCap.position.set(0, 0.04, -0.02);
  hairCap.rotation.x = -0.35;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // Subtle ears (exact)
  const earGeo = geo(new THREE.SphereGeometry(0.095, 16, 16));
  [-0.45, 0.45].forEach(xPos => {
    const ear = new THREE.Mesh(earGeo, matSkin);
    ear.position.set(xPos, -0.02, -0.02);
    ear.scale.set(0.55, 1.0, 0.8);
    ear.castShadow = true;
    headGroup.add(ear);
  });

  const nose = new THREE.Mesh(geo(new THREE.SphereGeometry(0.045, 14, 14)), matSkin);
  nose.position.set(0, -0.04, 0.45);
  headGroup.add(nose);

  const eyeGeo = geo(new THREE.SphereGeometry(0.062, 18, 18));
  const browGeo = geo(new THREE.BoxGeometry(0.11, 0.024, 0.02));
  const eyeMeshes: THREE.Mesh[] = [];
  const browMeshes: THREE.Mesh[] = [];
  [-0.16, 0.16].forEach(xPos => {
    const eye = new THREE.Mesh(eyeGeo, matEyes);
    eye.position.set(xPos, 0.04, 0.405);
    eye.scale.set(1.0, 1.05, 0.55);
    headGroup.add(eye);
    eyeMeshes.push(eye);

    const brow = new THREE.Mesh(browGeo, matHair);
    brow.position.set(xPos, 0.165, 0.41);
    brow.rotation.z = xPos < 0 ? 0.1 : -0.1;
    headGroup.add(brow);
    browMeshes.push(brow);
  });

  // Calm smile (exact torus arc from attached component)
  const smileCalm = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.065, 0.014, 10, 20, Math.PI)),
    matEyes
  );
  smileCalm.position.set(0, -0.12, 0.425);
  smileCalm.rotation.z = Math.PI;
  smileCalm.rotation.x = 0.25;
  headGroup.add(smileCalm);

  // Joy wider happy smile
  const smileJoy = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.095, 0.02, 10, 24, Math.PI)),
    matEyes
  );
  smileJoy.position.set(0, -0.11, 0.428);
  smileJoy.rotation.z = Math.PI;
  smileJoy.rotation.x = 0.25;
  smileJoy.visible = false;
  headGroup.add(smileJoy);

  // Focused calm straight mouth
  const smileFocused = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.02, 0.02)), matEyes);
  smileFocused.position.set(0, -0.155, 0.432);
  smileFocused.visible = false;
  headGroup.add(smileFocused);

  // --- Arms (exact shapes & pivots at ±0.37, y = 1.65) ---
  function createArm(xPos: number) {
    const armGroup = new THREE.Group();
    armGroup.position.set(xPos, 1.65, 0);

    const shoulder = new THREE.Mesh(geo(new THREE.SphereGeometry(0.105, 16, 16)), matSleeve);
    shoulder.castShadow = true;
    armGroup.add(shoulder);

    const sleeve = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.095, 0.09, 0.22, 16)), matSleeve);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const forearm = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.072, 0.068, 0.34, 16)), matSkin);
    forearm.position.y = -0.37;
    forearm.castShadow = true;
    armGroup.add(forearm);

    const hand = new THREE.Mesh(geo(new THREE.SphereGeometry(0.08, 16, 16)), matSkin);
    hand.position.y = -0.57;
    hand.castShadow = true;
    armGroup.add(hand);

    return armGroup;
  }

  const leftArm = createArm(-0.37);
  const rightArm = createArm(0.37); // Screen-right arm waves!
  character.add(leftArm, rightArm);

  // --- Legs (exact shapes & pivots at ±0.16, y = 0.95) ---
  function createLeg(xPos: number) {
    const legGroup = new THREE.Group();
    legGroup.position.set(xPos, 0.95, 0);

    const shorts = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.135, 0.13, 0.3, 18)), matShorts);
    shorts.position.y = -0.15;
    shorts.castShadow = true;
    legGroup.add(shorts);

    const skinLeg = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.095, 0.088, 0.3, 16)), matSkinLeg);
    skinLeg.position.y = -0.45;
    skinLeg.castShadow = true;
    legGroup.add(skinLeg);

    const sock = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.094, 0.092, 0.22, 16)), matSock);
    sock.position.y = -0.71;
    sock.castShadow = true;
    legGroup.add(sock);

    const shoe = new THREE.Mesh(geo(new THREE.SphereGeometry(0.115, 18, 16)), matShoes);
    shoe.position.set(0, -0.87, 0.06);
    shoe.scale.set(0.95, 0.65, 1.45);
    shoe.castShadow = true;
    legGroup.add(shoe);

    return legGroup;
  }

  const leftLeg = createLeg(-0.16);
  const rightLeg = createLeg(0.16);
  character.add(leftLeg, rightLeg);

  // =========================================================================
  // CAREER GETUP LAYERS (fitted cleanly onto the exact schoolboy body/shape!)
  // =========================================================================

  // Doctor: white open lab coat wrap, lapels, orange ID badge, stethoscope
  const doctorGetup = new THREE.Group();
  doctorGetup.name = 'GetupDoctor';
  const docCoat = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.322, 0.422, 0.88, 28, 1, false, 0.42, Math.PI * 2 - 0.84)),
    matShirtWhite
  );
  docCoat.position.y = 1.25;
  docCoat.castShadow = true;
  doctorGetup.add(docCoat);
  const lapelGeo = geo(new THREE.BoxGeometry(0.095, 0.35, 0.04));
  const docLapelL = new THREE.Mesh(lapelGeo, matShirtWhite);
  docLapelL.position.set(-0.145, 1.48, 0.315);
  docLapelL.rotation.set(-0.08, -0.25, -0.2);
  const docLapelR = new THREE.Mesh(lapelGeo, matShirtWhite);
  docLapelR.position.set(0.145, 1.48, 0.315);
  docLapelR.rotation.set(-0.08, 0.25, 0.2);
  doctorGetup.add(docLapelL, docLapelR);
  const docBadge = new THREE.Mesh(geo(new THREE.BoxGeometry(0.095, 0.072, 0.025)), matOrange);
  docBadge.position.set(0.19, 1.47, 0.32);
  docBadge.rotation.y = 0.28;
  doctorGetup.add(docBadge);
  const stethArc = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.24, 0.022, 10, 28, Math.PI * 1.25)),
    matShoes
  );
  stethArc.position.set(0, 1.66, 0.055);
  stethArc.rotation.set(Math.PI * 0.52, 0, Math.PI * 0.88);
  doctorGetup.add(stethArc);
  const stethDrop = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.017, 0.017, 0.25, 10)), matShoes);
  stethDrop.position.set(-0.08, 1.42, 0.35);
  doctorGetup.add(stethDrop);
  const stethBell = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.052, 0.052, 0.026, 18)), matSteel);
  stethBell.rotation.x = Math.PI / 2;
  stethBell.position.set(-0.08, 1.28, 0.362);
  doctorGetup.add(stethBell);
  character.add(doctorGetup);

  // Engineer: orange safety hard hat snugly atop smooth hair cap, hi-vis orange stripes, blueprint tube
  const engineerGetup = new THREE.Group();
  engineerGetup.name = 'GetupEngineer';
  const hatDome = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.51, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    matHardHat
  );
  hatDome.position.set(0, 2.34, -0.01);
  hatDome.rotation.x = -0.18;
  hatDome.castShadow = true;
  const hatBrim = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.53, 0.545, 0.042, 28)), matHardHat);
  hatBrim.position.set(0, 2.34, 0.05);
  hatBrim.scale.set(0.98, 1, 1.15);
  hatBrim.rotation.x = -0.18;
  hatBrim.castShadow = true;
  const hatRidge = new THREE.Mesh(geo(new THREE.BoxGeometry(0.085, 0.065, 0.52)), matHardHat);
  hatRidge.position.set(0, 2.83, -0.01);
  hatRidge.rotation.x = -0.18;
  // Mount hard hat inside headGroup so it moves & tilts cleanly with the head!
  const engHatGroup = new THREE.Group();
  engHatGroup.add(hatDome, hatBrim, hatRidge);
  engHatGroup.position.set(0, -2.2, 0);
  headGroup.add(engHatGroup);

  const hiVis1 = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.352, 0.368, 0.062, 28)), matOrange);
  hiVis1.position.y = 1.24;
  const hiVis2 = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.372, 0.386, 0.048, 28)), matOrange);
  hiVis2.position.y = 1.08;
  const bpTube = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.066, 0.066, 0.76, 16)), matBlueprint);
  bpTube.position.set(0.06, 1.38, -0.37);
  bpTube.rotation.z = -0.58;
  bpTube.castShadow = true;
  const bpCap = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.07, 0.07, 0.055, 16)), matPaper);
  bpCap.position.set(0.26, 1.68, -0.37);
  bpCap.rotation.z = -0.58;
  engineerGetup.add(hiVis1, hiVis2, bpTube, bpCap);
  character.add(engineerGetup);

  // Lawyer: tailored black advocate coat, twin white neck bands, gold-trimmed law book (on non-waving left arm)
  const lawyerGetup = new THREE.Group();
  lawyerGetup.name = 'GetupLawyer';
  const advCoat = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.322, 0.425, 0.9, 28, 1, false, 0.36, Math.PI * 2 - 0.72)),
    matLawyerBlack
  );
  advCoat.position.y = 1.24;
  advCoat.castShadow = true;
  const bandGeo = geo(new THREE.BoxGeometry(0.05, 0.23, 0.025));
  const bandL = new THREE.Mesh(bandGeo, matShirtWhite);
  bandL.position.set(-0.036, 1.56, 0.325);
  bandL.rotation.set(-0.14, 0, -0.05);
  const bandR = new THREE.Mesh(bandGeo, matShirtWhite);
  bandR.position.set(0.036, 1.56, 0.325);
  bandR.rotation.set(-0.14, 0, 0.05);
  const lawLapelL = new THREE.Mesh(lapelGeo, matLawyerBlack);
  lawLapelL.position.set(-0.145, 1.48, 0.315);
  lawLapelL.rotation.set(-0.08, -0.25, -0.2);
  const lawLapelR = new THREE.Mesh(lapelGeo, matLawyerBlack);
  lawLapelR.position.set(0.145, 1.48, 0.315);
  lawLapelR.rotation.set(-0.08, 0.25, 0.2);
  lawyerGetup.add(advCoat, bandL, bandR, lawLapelL, lawLapelR);
  character.add(lawyerGetup);

  const lawBook = new THREE.Group();
  lawBook.position.set(0, -0.46, 0.09);
  lawBook.rotation.set(0.15, 0.1, -0.2);
  const bookCover = new THREE.Mesh(geo(new THREE.BoxGeometry(0.22, 0.28, 0.072)), matLawyerBlack);
  bookCover.castShadow = true;
  const bookPages = new THREE.Mesh(geo(new THREE.BoxGeometry(0.2, 0.26, 0.054)), matPaper);
  bookPages.position.x = -0.014;
  const bookGold = new THREE.Mesh(geo(new THREE.BoxGeometry(0.028, 0.22, 0.078)), matGold);
  bookGold.position.x = 0.084;
  lawBook.add(bookCover, bookPages, bookGold);
  leftArm.add(lawBook);

  // Officer: charcoal formal suit jacket, white shirt V-front, orange silk tie, pocket square, lapel pin, briefcase
  const officerGetup = new THREE.Group();
  officerGetup.name = 'GetupOfficer';
  const suitJacket = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.32, 0.412, 0.84, 28, 1, false, 0.38, Math.PI * 2 - 0.76)),
    matOfficerSuit
  );
  suitJacket.position.y = 1.28;
  suitJacket.castShadow = true;
  const shirtFront = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.305, 0.384, 0.7, 24, 1, false, -0.38, 0.76)),
    matShirtWhite
  );
  shirtFront.position.y = 1.335;
  const offLapelL = new THREE.Mesh(lapelGeo, matOfficerSuit);
  offLapelL.position.set(-0.145, 1.48, 0.315);
  offLapelL.rotation.set(-0.08, -0.25, -0.2);
  const offLapelR = new THREE.Mesh(lapelGeo, matOfficerSuit);
  offLapelR.position.set(0.145, 1.48, 0.315);
  offLapelR.rotation.set(-0.08, 0.25, 0.2);
  const pocketSquare = new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.05, 0.024)), matOrange);
  pocketSquare.position.set(0.19, 1.46, 0.315);
  pocketSquare.rotation.set(0, 0.25, 0.14);
  const lapelPin = new THREE.Mesh(geo(new THREE.SphereGeometry(0.022, 12, 10)), matGold);
  lapelPin.position.set(-0.165, 1.56, 0.34);
  officerGetup.add(suitJacket, shirtFront, offLapelL, offLapelR, pocketSquare, lapelPin);
  character.add(officerGetup);

  const briefcase = new THREE.Group();
  briefcase.position.set(-0.08, -0.6, 0.02);
  const caseBody = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 0.3, 0.4)), matLeather);
  caseBody.position.y = -0.11;
  caseBody.castShadow = true;
  const caseHandle = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.06, 0.015, 8, 16, Math.PI)),
    matLeather
  );
  caseHandle.rotation.y = Math.PI / 2;
  caseHandle.position.set(0, 0.04, 0);
  const caseClasp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.112, 0.036, 0.052)), matGold);
  caseClasp.position.set(0, -0.02, 0);
  briefcase.add(caseBody, caseHandle, caseClasp);
  leftArm.add(briefcase);

  const applyCareer = (career: CareerId): CareerTheme => {
    const theme = CAREER_THEMES[career];
    matTorso.color.setHex(theme.torsoHex);
    matWaist.color.setHex(theme.waistHex);
    matCollar.color.setHex(theme.collarHex);
    matTie.color.setHex(theme.tieHex);
    matSleeve.color.setHex(theme.sleeveHex);
    matShorts.color.setHex(theme.shortsHex);
    matSkinLeg.color.setHex(theme.skinLegHex);
    matSock.color.setHex(theme.sockHex);
    matShoes.color.setHex(theme.shoeHex);
    matDisc.color.setHex(theme.discHex);

    bagGroup.visible = theme.showBackpack;
    straps.forEach(s => {
      s.visible = theme.showBackpack;
    });
    tieGroup.visible = theme.showTie;

    doctorGetup.visible = career === 'doctor';
    engineerGetup.visible = career === 'engineer';
    engHatGroup.visible = career === 'engineer';
    lawyerGetup.visible = career === 'lawyer';
    lawBook.visible = career === 'lawyer';
    officerGetup.visible = career === 'officer';
    briefcase.visible = career === 'officer';

    // Ensure orange coat stripes sit strictly on top of torso without hiding under shirt
    if (career === 'engineer') {
      matEngineerCoat.color.setHex(MASCOT_COLORS.engineerCoat);
    }

    return theme;
  };

  const targetHairColor = new THREE.Color(MASCOT_COLORS.hairBrown);
  let targetBrowY = 0.165;
  let targetBrowTilt = 0.1;
  let targetCalmScaleX = 1;
  let targetCalmScaleY = 1;
  let targetCalmOn = 1;
  let targetJoyOn = 0;
  let targetFocusedOn = 0;

  const updateAppearance = (dt: number, instant = false) => {
    const [leftBrow, rightBrow] = browMeshes;
    if (instant) {
      matHair.color.copy(targetHairColor);
      leftBrow.position.y = targetBrowY;
      rightBrow.position.y = targetBrowY;
      leftBrow.rotation.z = targetBrowTilt;
      rightBrow.rotation.z = -targetBrowTilt;

      smileCalm.visible = targetCalmOn > 0.5;
      smileCalm.scale.set(
        smileCalm.visible ? targetCalmScaleX : 0.001,
        smileCalm.visible ? targetCalmScaleY : 0.001,
        1
      );
      smileJoy.visible = targetJoyOn > 0.5;
      smileJoy.scale.set(
        smileJoy.visible ? 1 : 0.001,
        smileJoy.visible ? 1 : 0.001,
        1
      );
      smileFocused.visible = targetFocusedOn > 0.5;
      smileFocused.scale.set(
        smileFocused.visible ? 1 : 0.001,
        smileFocused.visible ? 1 : 0.001,
        1
      );
      return;
    }

    const colorAlpha = 1 - Math.exp(-12 * dt);
    matHair.color.lerp(targetHairColor, colorAlpha);

    leftBrow.position.y = THREE.MathUtils.damp(leftBrow.position.y, targetBrowY, 15, dt);
    rightBrow.position.y = THREE.MathUtils.damp(rightBrow.position.y, targetBrowY, 15, dt);
    leftBrow.rotation.z = THREE.MathUtils.damp(leftBrow.rotation.z, targetBrowTilt, 15, dt);
    rightBrow.rotation.z = THREE.MathUtils.damp(rightBrow.rotation.z, -targetBrowTilt, 15, dt);

    const calmTx = targetCalmOn ? targetCalmScaleX : 0.001;
    const calmTy = targetCalmOn ? targetCalmScaleY : 0.001;
    smileCalm.scale.x = THREE.MathUtils.damp(smileCalm.scale.x, calmTx, 18, dt);
    smileCalm.scale.y = THREE.MathUtils.damp(smileCalm.scale.y, calmTy, 18, dt);
    smileCalm.visible = smileCalm.scale.y > 0.04 || targetCalmOn > 0.5;

    const joyT = targetJoyOn ? 1 : 0.001;
    smileJoy.scale.x = THREE.MathUtils.damp(smileJoy.scale.x, joyT, 18, dt);
    smileJoy.scale.y = THREE.MathUtils.damp(smileJoy.scale.y, joyT, 18, dt);
    smileJoy.visible = smileJoy.scale.y > 0.04 || targetJoyOn > 0.5;

    const focusT = targetFocusedOn ? 1 : 0.001;
    smileFocused.scale.x = THREE.MathUtils.damp(smileFocused.scale.x, focusT, 18, dt);
    smileFocused.scale.y = THREE.MathUtils.damp(smileFocused.scale.y, focusT, 18, dt);
    smileFocused.visible = smileFocused.scale.y > 0.04 || targetFocusedOn > 0.5;
  };

  const applyHairColor = (hair: MascotHairColor, instant = false) => {
    targetHairColor.setHex(hair === 'black' ? MASCOT_COLORS.hairBlack : MASCOT_COLORS.hairBrown);
    if (instant) matHair.color.copy(targetHairColor);
  };

  const applyEmotion = (emotion: MascotEmotionId, instant = false) => {
    targetCalmOn = emotion === 'neutral' || emotion === 'proud' ? 1 : 0;
    targetJoyOn = emotion === 'joy' ? 1 : 0;
    targetFocusedOn = emotion === 'focused' ? 1 : 0;

    if (emotion === 'joy') {
      targetBrowY = 0.185;
      targetBrowTilt = 0.18;
      targetCalmScaleX = 1;
      targetCalmScaleY = 1;
    } else if (emotion === 'proud') {
      targetBrowY = 0.175;
      targetBrowTilt = 0.12;
      targetCalmScaleX = 1.18;
      targetCalmScaleY = 1.05;
    } else if (emotion === 'focused') {
      targetBrowY = 0.145;
      targetBrowTilt = -0.18;
      targetCalmScaleX = 1;
      targetCalmScaleY = 1;
    } else {
      targetBrowY = 0.165;
      targetBrowTilt = 0.1;
      targetCalmScaleX = 1;
      targetCalmScaleY = 1;
    }

    if (instant) updateAppearance(0.016, true);
  };

  applyCareer('student');
  applyHairColor('brown', true);
  applyEmotion('neutral', true);

  return {
    parts: {
      groundDisc,
      contactShadow,
      character,
      headGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      eyeMeshes,
      browMeshes,
      smileCalm,
      smileJoy,
      smileFocused,
      bagGroup,
      straps,
      tieGroup,
    },
    applyCareer,
    applyHairColor,
    applyEmotion,
    updateAppearance,
    dispose: () => {
      disposables.forEach(item => item.dispose());
    },
  };
}
