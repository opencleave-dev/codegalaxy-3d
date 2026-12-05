import * as THREE from 'three'

export function createCosmicDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDir;

      // Fast smooth trigonometric-harmonic 3D nebula field (6x fewer ALU ops than 3D hash FBM)
      float harmonicCloud(vec3 p) {
        float c1 = sin(p.x * 2.1 + cos(p.y * 1.9 + p.z * 1.4));
        float c2 = cos(p.z * 2.7 - sin(p.x * 1.6 - p.y * 2.3));
        float c3 = sin((p.x + p.y - p.z) * 3.4);
        return (c1 * 0.5 + c2 * 0.35 + c3 * 0.15) * 0.5 + 0.5;
      }

      void main() {
        vec3 d = normalize(vDir);
        float drift = uTime * 0.012;

        float band = exp(-abs(d.y * 2.8 + sin(d.x * 2.1) * 0.24));
        float n1 = harmonicCloud(d * 1.45 + vec3(drift, -drift * 0.5, drift * 0.35));
        float n2 = harmonicCloud(d * 2.85 - vec3(drift * 0.6, drift * 0.3, 0.2));
        float dust = pow(max(n1 * 0.62 + n2 * 0.38, 0.0001), 2.2);

        vec3 voidCol = vec3(0.004, 0.007, 0.02);
        vec3 cyanNebula = vec3(0.018, 0.095, 0.23);
        vec3 violetNebula = vec3(0.088, 0.028, 0.195);
        vec3 indigoCore = vec3(0.024, 0.052, 0.155);

        vec3 col = voidCol;
        col += indigoCore * band * 0.45;
        col += cyanNebula * smoothstep(0.30, 0.90, n1) * (0.34 + 0.68 * band);
        col += violetNebula * smoothstep(0.34, 0.92, n2) * (0.28 + 0.58 * band);
        col += vec3(0.055, 0.145, 0.29) * dust * band * 0.45;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

export function createStarfieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        vTwinkle = 0.62 + 0.38 * sin(uTime * 1.45 + aPhase * 6.2831);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(-mvPosition.z, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (160.0 / dist), 1.0, 14.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;

        float core = exp(-d * d * 8.5);
        float halo = pow(max(1.0 - d, 0.0001), 2.5) * 0.42;
        float alpha = (core + halo) * vTwinkle;
        vec3 col = vColor * (0.88 + core * 0.95) * vTwinkle;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}
