"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Outfit = {
  top: string;
  topSecondary: string;
  sleeves: string;
  trousers: string;
  jacket: boolean;
};

/**
 * A tidy turntable mannequin (procedural Three.js) showing the selected
 * outfit's colourway. This is the presentation layer: the real garment fit
 * is the Clothsy try-on photo next to it. The mannequin idles with a slow
 * turntable rotation and a gentle breathing sway; drag to spin it yourself.
 *
 * Built from primitives with intentional proportions (no sloppy stretched
 * boxes): tapered torso, rounded head, capsule limbs, grounded by a soft
 * contact shadow. Lit with a key light + hemisphere fill + RoomEnvironment
 * IBL, ACES tone mapping.
 */
export default function AvatarViewer({ outfit }: { outfit: Outfit }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const outfitRef = useRef(outfit);
  outfitRef.current = outfit;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 1.0, 3.6);
    camera.lookAt(0, 0.9, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    // ---- Lights ---------------------------------------------------------
    const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8a7f70, 0.85);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.2, 3.4, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.5;
    key.shadow.camera.right = 1.5;
    key.shadow.camera.top = 2.5;
    key.shadow.camera.bottom = -0.5;
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xdfe8ff, 0.9);
    rim.position.set(-2.4, 2.2, -2.0);
    scene.add(rim);

    // ---- Ground ---------------------------------------------------------
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 48),
      new THREE.MeshStandardMaterial({ color: 0xded5c4, roughness: 0.95 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.001;
    disc.receiveShadow = true;
    scene.add(disc);

    // ---- Materials ------------------------------------------------------
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.45 });
    const topMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const top2Mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const sleeveMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const trouserMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });

    function applyOutfit(o: Outfit) {
      topMat.color.set(o.top);
      top2Mat.color.set(o.topSecondary);
      sleeveMat.color.set(o.sleeves);
      trouserMat.color.set(o.trousers);
      jacketGroup.visible = o.jacket;
      shirtV.visible = o.jacket;
    }

    // ---- Mannequin ------------------------------------------------------
    const figure = new THREE.Group();
    figure.scale.setScalar(0.88);
    scene.add(figure);

    const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      figure.add(mesh);
      return mesh;
    };

    // Legs (trousers): capsules from hip to ankle.
    const legGeo = new THREE.CapsuleGeometry(0.075, 0.62, 6, 14);
    const legL = add(new THREE.Mesh(legGeo, trouserMat), -0.095, 0.44, 0);
    const legR = add(new THREE.Mesh(legGeo, trouserMat), 0.095, 0.44, 0);
    legL.rotation.z = 0.02;
    legR.rotation.z = -0.02;

    // Shoes.
    const shoeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.26);
    add(new THREE.Mesh(shoeGeo, shoeMat), -0.095, 0.035, 0.045);
    add(new THREE.Mesh(shoeGeo, shoeMat), 0.095, 0.035, 0.045);

    // Torso: tapered cylinder (shoulders wider than waist), flattened in depth.
    const torsoGeo = new THREE.CylinderGeometry(0.185, 0.155, 0.56, 20);
    const torso = add(new THREE.Mesh(torsoGeo, topMat), 0, 1.06, 0);
    torso.scale.z = 0.62;

    // Shirt V / inner layer shown when a jacket is worn.
    const shirtV = add(
      new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.02), top2Mat),
      0,
      1.14,
      0.105
    );
    shirtV.scale.z = 1;

    // Jacket shell: slightly larger tapered cylinder, open front suggested by
    // the shirt panel above; rendered as a thin shell around the torso.
    const jacketGroup = new THREE.Group();
    figure.add(jacketGroup);
    const jacketGeo = new THREE.CylinderGeometry(0.2, 0.175, 0.58, 20, 1, true, Math.PI * 0.18, Math.PI * 1.64);
    const jacket = new THREE.Mesh(jacketGeo, sleeveMat);
    jacket.position.set(0, 1.06, 0);
    jacket.scale.z = 0.62;
    jacket.castShadow = true;
    jacket.material.side = THREE.DoubleSide;
    jacketGroup.add(jacket);

    // Arms: capsules hanging at the sides, slight outward angle.
    const armGeo = new THREE.CapsuleGeometry(0.062, 0.5, 6, 12);
    const armL = add(new THREE.Mesh(armGeo, sleeveMat), -0.245, 1.0, 0);
    const armR = add(new THREE.Mesh(armGeo, sleeveMat), 0.245, 1.0, 0);
    armL.rotation.z = 0.1;
    armR.rotation.z = -0.1;

    // Hands.
    const handGeo = new THREE.SphereGeometry(0.056, 12, 10);
    add(new THREE.Mesh(handGeo, skin), -0.275, 0.68, 0);
    add(new THREE.Mesh(handGeo, skin), 0.275, 0.68, 0);

    // Neck + head.
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.09, 14), skin), 0, 1.38, 0);
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), skin), 0, 1.52, 0);
    head.scale.y = 1.15;

    // Peci (black cap) — a nod to the demo photo.
    const peci = add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.09, 20), hair),
      0,
      1.6,
      0
    );
    peci.scale.y = 1;

    applyOutfit(outfitRef.current);

    // ---- Interaction: drag to rotate, auto turntable --------------------
    let targetRot = 0;
    let dragging = false;
    let lastX = 0;
    let lastInteract = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastInteract = performance.now();
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetRot += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
      lastInteract = performance.now();
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointercancel", onUp);

    // ---- Resize ---------------------------------------------------------
    const resize = () => {
      const w = mount.clientWidth;
      const h = 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // ---- Animate --------------------------------------------------------
    let raf = 0;
    let lastT = performance.now();
    let t = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - lastT) / 1000, 0.05);
      lastT = now;
      t += dt;
      // Idle breathing + gentle arm sway.
      torso.scale.y = 1 + Math.sin(t * 1.4) * 0.012;
      armL.rotation.x = Math.sin(t * 1.4) * 0.03;
      armR.rotation.x = -Math.sin(t * 1.4) * 0.03;
      head.rotation.y = Math.sin(t * 0.5) * 0.08;
      // Slow turntable when the user has not dragged recently (time-based,
      // so the speed is the same at any frame rate: ~23°/s).
      if (!dragging && performance.now() - lastInteract > 1500) {
        targetRot += dt * 0.4;
      }
      figure.rotation.y += (targetRot - figure.rotation.y) * Math.min(1, dt * 8);
      renderer.render(scene, camera);
    };
    animate();

    // React to outfit changes.
    const interval = window.setInterval(() => applyOutfit(outfitRef.current), 300);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(interval);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointercancel", onUp);
      pmrem.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={mountRef} className="avatar-wrap" aria-label="3D outfit preview" />;
}
