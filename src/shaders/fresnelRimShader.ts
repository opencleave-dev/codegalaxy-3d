import * as THREE from 'three'

export function createInstancedFresnelMaterial(power = 2.2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: power },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aRimColor;
      attribute float aRimIntensity;

      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      varying vec3 vRimColor;
      varying float vRimIntensity;

      void main() {
        vRimColor = aRimColor;
        vRimIntensity = aRimIntensity;
        vLocalPos = normalize(position);

        #ifdef USE_INSTANCING
          vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vNormalView = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif

        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;

      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      varying vec3 vRimColor;
      varying float vRimIntensity;

      void main() {
        if (vRimIntensity <= 0.01) discard;

        vec3 viewDir = normalize(vViewPos);
        vec3 norm = normalize(vNormalView);
        float ndotv = clamp(abs(dot(viewDir, norm)), 0.0, 1.0);
        float rim = pow(max(1.0 - ndotv, 0.0001), uPower);
        float outerFeather = smoothstep(0.0, 0.24, ndotv);
        float fresnel = rim * outerFeather * 1.5;

        float wave = 0.85 + 0.15 * sin(uTime * 3.8 + vLocalPos.y * 5.0);
        float scan = 0.92 + 0.08 * cos(uTime * 2.2 - vLocalPos.x * 4.0);

        vec3 glow = vRimColor * fresnel * vRimIntensity * wave * scan;
        float alpha = clamp(fresnel * 0.92, 0.0, 1.0);
        gl_FragColor = vec4(glow, alpha);
      }
    `,
  })
}

export function createNebulaShellMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.12 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = normalize(position);
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        vec3 norm = normalize(vNormalView);
        float ndotv = clamp(dot(viewDir, norm), 0.0, 1.0);

        float coreSoft = pow(max(ndotv, 0.0001), 1.65);
        float swirl = 0.78 + 0.22 * sin(vLocalPos.x * 4.0 + uTime * 0.45) * cos(vLocalPos.z * 3.5 - uTime * 0.35);
        float alpha = coreSoft * uOpacity * swirl;
        gl_FragColor = vec4(uColor * (0.9 + swirl * 0.3), alpha);
      }
    `,
  })
}
