import React from 'react';
import {Composition, AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';

const Probe: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#101418', color: '#fff'}}>
      <ThreeCanvas width={1920} height={1080} camera={{position: [0, 0, 5], fov: 40}}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <mesh rotation={[f * 0.05, f * 0.08, 0]}>
          <torusKnotGeometry args={[1, 0.32, 200, 32]} />
          <meshStandardMaterial color="#19d3c5" metalness={0.4} roughness={0.3} />
        </mesh>
      </ThreeCanvas>
      <AbsoluteFill style={{padding: 80, fontSize: 64}}>
        <div style={{fontFamily: 'Noto Serif SC', fontWeight: 900}}>动势视界 · 测深 潮汐 信标</div>
        <div style={{fontFamily: 'Noto Sans SC', fontWeight: 900}}>概念动画 第 {f} 帧</div>
        <div style={{fontFamily: 'Cambria Math'}}>∑ ∫ ∂ψ/∂t = −iĤψ  ∇×E  ζ(s)=∏(1−p⁻ˢ)⁻¹ ≈ ∞ √π</div>
        <div style={{fontFamily: 'Anton'}}>ANTON DISPLAY 0123456789</div>
        <div style={{fontFamily: 'Bodoni Moda 11pt', fontWeight: 900}}>Bodoni Moda Didone</div>
        <div style={{fontFamily: 'Barlow Condensed', fontWeight: 800}}>BARLOW CONDENSED EXTRABOLD</div>
        <div style={{fontFamily: 'Source Code Pro'}}>Source Code Pro 0xA7 {'{}'} =&gt;</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <Composition id="Probe" component={Probe} width={1920} height={1080} fps={30} durationInFrames={30} />
);
