import * as THREE from 'three'

export function createEnergyBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aProgress;
      attribute float aCross;
      attribute vec3 aColor;
      attribute float aSeed;
      attribute float aIntensity;

      varying float vProgress;
      varying float vCross;
      varying vec3 vColor;
      varying float vSeed;
      varying float vIntensity;

      void main() {
        vProgress = aProgress;
        vCross = aCross;
        vColor = aColor;
        vSeed = aSeed;
        vIntensity = aIntensity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;

      varying float vProgress;
      varying float vCross;
      varying vec3 vColor;
      varying float vSeed;
      varying float vIntensity;

      void main() {
        if (vIntensity <= 0.01) discard;

        // Cylindrical plasma core cross-section
        float radial = clamp(1.0 - abs(vCross), 0.0, 1.0);
        float core = pow(max(radial, 0.0001), 2.3);

        // Directional traveling energy packets flowing from provider (0.0) -> importer (1.0)
        float flowSpeed = mix(0.42, 1.15, clamp(vIntensity * 0.45, 0.0, 1.0));
        float phase = fract(vProgress * 2.2 - uTime * flowSpeed + vSeed);
        float packet = smoothstep(0.0, 0.12, phase) * exp(-phase * 5.2);
        float secondaryPacket = smoothstep(0.0, 0.14, fract(phase + 0.5)) * exp(-fract(phase + 0.5) * 6.5) * 0.5;

        // Soft taper at endpoints so beams enter spheres seamlessly
        float edgeFade = smoothstep(0.0, 0.08, vProgress) * smoothstep(1.0, 0.92, vProgress);

        float beamEnergy = (0.22 + packet * 1.45 + secondaryPacket * 0.85) * core * edgeFade;
        vec3 col = vColor * vIntensity * beamEnergy;

        // White-hot center along intense pulses
        col += vec3(0.45, 0.65, 0.9) * packet * pow(max(radial, 0.0001), 4.0) * vIntensity * 0.42 * edgeFade;

        float alpha = clamp(beamEnergy * vIntensity * 0.9, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}
