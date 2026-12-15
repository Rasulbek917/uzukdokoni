'use client';
/* eslint-disable react-hooks/immutability -- three.js obyektlari React holati emas, ular joyida o'zgartiriladi */
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { MathUtils, Spherical, Vector3 } from 'three';

export interface ViewFrame {
  position: Vector3;
  target: Vector3;
  fit: number;
}

/** Aylantirish tugmalari uchun umumiy boshqaruv: kadrlar ketma-ketligi ham, 3D model ham shuni bajaradi. */
export interface StageHandle {
  zoom: (factor: number) => void;
  rotate: (azimuth: number, elevation: number) => void;
  reset: () => void;
}
export interface RigHandle extends StageHandle {
  /** Kamerani yangi rakursga olib boradi; birinchi marta darhol qo'yadi. */
  frame: (view: ViewFrame) => void;
}

interface Props {
  handle: Ref<RigHandle>;
  spin: boolean;
  /** Sahifa ichida turganda vertikal surish va g'ildirak sahifaniki bo'lib qoladi */
  inPage: boolean;
  onGrab: () => void;
  onReady: () => void;
  onFail: () => void;
}

export function OrbitRig({ handle, spin, inPage, onGrab, onReady, onFail }: Props) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef<{ target: Vector3; offset: Spherical } | null>(null);
  const home = useRef<ViewFrame | null>(null);
  const drawn = useRef(false);

  useImperativeHandle(handle, () => {
    const travel = (view: ViewFrame) => {
      goal.current = { target: view.target.clone(), offset: new Spherical().setFromVector3(view.position.clone().sub(view.target)) };
      invalidate();
    };
    const now = () => ({
      target: goal.current?.target ?? controls.current!.target.clone(),
      offset: goal.current?.offset ?? new Spherical().setFromVector3(camera.position.clone().sub(controls.current!.target)),
    });
    return {
      frame(view) {
        const orbit = controls.current;
        if (!orbit) return;
        const first = home.current === null;
        home.current = view;
        orbit.minDistance = view.fit * 0.36;
        orbit.maxDistance = view.fit * 1.5;
        if (!first) return travel(view);
        camera.position.copy(view.position);
        orbit.target.copy(view.target);
        orbit.update();
        invalidate();
      },
      zoom(factor) {
        const next = now();
        next.offset.radius = MathUtils.clamp(next.offset.radius * factor, controls.current!.minDistance, controls.current!.maxDistance);
        goal.current = next;
        invalidate();
      },
      rotate(azimuth, elevation) {
        const next = now();
        next.offset.theta += azimuth;
        next.offset.phi = MathUtils.clamp(next.offset.phi - elevation, 0.15, 2.6);
        goal.current = next;
        invalidate();
      },
      reset: () => home.current && travel(home.current),
    };
  }, [camera, invalidate]);

  useEffect(() => {
    const element = controls.current?.domElement;
    if (!element) return;
    element.style.touchAction = inPage ? 'pan-y' : 'none';
    const passWheel = (event: WheelEvent) => {
      if (inPage && !event.ctrlKey) event.stopPropagation();
    };
    element.addEventListener('wheel', passWheel, { capture: true, passive: true });
    gl.domElement.addEventListener('webglcontextlost', onFail);
    return () => {
      element.removeEventListener('wheel', passWheel, { capture: true });
      gl.domElement.removeEventListener('webglcontextlost', onFail);
    };
  }, [gl, inPage, onFail]);

  useEffect(() => invalidate(), [spin, invalidate]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    if (orbit && goal.current) {
      const { target, offset } = goal.current;
      const share = 1 - Math.exp(-7 * Math.min(delta, 0.05));
      const current = new Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      let turn = (offset.theta - current.theta) % (Math.PI * 2);
      if (Math.abs(turn) > Math.PI) turn -= Math.sign(turn) * Math.PI * 2;
      current.theta += turn * share;
      current.phi += (offset.phi - current.phi) * share;
      current.radius += (offset.radius - current.radius) * share;
      orbit.target.lerp(target, share);
      camera.position.setFromSpherical(current).add(orbit.target);
      const left = Math.abs(turn) + Math.abs(offset.phi - current.phi) + Math.abs(offset.radius / current.radius - 1);
      if (left < 0.004) goal.current = null;
      orbit.update();
      invalidate();
    }
    if (!drawn.current && home.current) {
      drawn.current = true;
      requestAnimationFrame(onReady);
    }
  });

  return (
    <OrbitControls
      ref={controls} enablePan={false} enableDamping rotateSpeed={0.85} minPolarAngle={0.15} maxPolarAngle={2.6}
      autoRotate={spin} autoRotateSpeed={1.4}
      onStart={() => {
        goal.current = null;
        onGrab();
      }}
    />
  );
}
