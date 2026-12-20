'use client';
/* eslint-disable react-hooks/immutability -- three.js obyektlari React holati emas, joyida o'zgartiriladi */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { Box3, NeutralToneMapping, Sphere, type Group } from 'three';
import type { RingLook } from '@/lib/ring-look';
import { createRingModel } from '@/three/ring-model';
import { createBrightStudio } from '@/three/ring-stage';

/** Chatdagi kichik 3D ko'rinish: uzuk sekin aylanib turadi. */
export default function RingPreview({ look }: { look: RingLook }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 24, near: 1, far: 400, position: [0, 18, 70] }} gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}>
      <Ring look={look} />
    </Canvas>
  );
}

function Ring({ look }: { look: RingLook }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const holder = useRef<Group>(null);

  useLayoutEffect(() => {
    const studio = createBrightStudio(gl);
    scene.environment = studio.texture;
    const model = createRingModel(look);
    const sphere = new Box3().setFromObject(model.group).getBoundingSphere(new Sphere());
    model.group.position.sub(sphere.center);
    holder.current!.add(model.group);
    // Uzuk kadrga to'liq sig'adigan masofa (fov 24°)
    const distance = sphere.radius / Math.sin((12 * Math.PI) / 180) * 1.05;
    camera.position.set(0, distance * 0.28, distance * 0.96);
    camera.lookAt(0, 0, 0);
    holder.current!.rotation.set(0.25, -0.6, 0);
    return () => {
      model.group.removeFromParent();
      model.dispose();
      scene.environment = null;
      studio.dispose();
    };
  }, [gl, scene, camera, look]);

  useFrame((_, delta) => {
    if (holder.current) holder.current.rotation.y += delta * 0.5;
  });
  return <group ref={holder} />;
}
