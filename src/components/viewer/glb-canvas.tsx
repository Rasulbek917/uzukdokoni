'use client';
/* eslint-disable react-hooks/immutability -- three.js obyektlari joyida o'zgartiriladi */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, type Ref } from 'react';
import { NeutralToneMapping } from 'three';
import { loadRingGlb } from '@/three/load-glb';
import type { RingModel } from '@/three/ring-model';
import { createBrightStudio, createStageProps, STAGE_FOV, viewOf } from '@/three/ring-stage';
import { OrbitRig, type RigHandle } from './orbit-rig';

interface Props {
  url: string;
  spin: boolean;
  handle: Ref<RigHandle>;
  onProgress: (share: number) => void;
  onReady: () => void;
  onFail: () => void;
  onGrab: () => void;
}

/** Yuklangan GLB uzuk: studiya yorug'ligi, oltin aksi va pastdagi yumshoq soya bilan. */
export default function GlbCanvas(props: Props) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.6]} camera={{ fov: STAGE_FOV, near: 1, far: 400 }} gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}>
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ url, spin, handle, onProgress, onReady, onFail, onGrab }: Props) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const rig = useRef<RigHandle>(null);
  const shape = useRef<RingModel>(null);
  const ratio = useRef(aspect);

  useLayoutEffect(() => {
    const studio = createBrightStudio(gl);
    scene.environment = studio.texture;
    return () => {
      scene.environment = null;
      studio.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    const props = createStageProps();
    let gone = false;
    loadRingGlb(url, onProgress).then(
      (model) => {
        if (gone) return model.dispose();
        shape.current = model;
        props.fit(model);
        scene.add(model.group, props.group);
        rig.current?.frame(viewOf(model, 'side', ratio.current));
        invalidate();
      },
      () => !gone && onFail(),
    );
    return () => {
      gone = true;
      scene.remove(props.group);
      shape.current?.group.removeFromParent();
      shape.current?.dispose();
      shape.current = null;
      props.dispose();
    };
  }, [url, scene, invalidate, onProgress, onFail]);

  useEffect(() => {
    ratio.current = aspect;
    if (shape.current) rig.current?.frame(viewOf(shape.current, 'side', aspect));
  }, [aspect]);

  return (
    <OrbitRig
      handle={(value) => {
        rig.current = value;
        if (typeof handle === 'function') handle(value);
        else if (handle) handle.current = value;
      }}
      spin={spin} inPage={false} onGrab={onGrab} onReady={onReady} onFail={onFail}
    />
  );
}
