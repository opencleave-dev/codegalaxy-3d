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

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
            f.y
          ),
          mix(
            mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float amp = 0.55;
        for (int i = 0; i < 3; i++) {
          v += amp * noise3(p);
          p = p * 2.07 + vec3(1.7, 9.2, 4.1);
          amp *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float drift = uTime * 0.008;

        // Deep obsidian void with subtle galactic dust lanes for high foreground contrast
        float band = exp(-abs(d.y * 2.7 + sin(d.x * 2.2) * 0.25));
        float n1 = fbm(d * 2.5 + vec3(drift, -drift * 0.6, drift * 0.4));
        float n2 = fbm(d * 4.8 - vec3(drift * 0.7, drift * 0.3, 0.0));
        float ridge = pow(max(n1 * 0.65 + n2 * 0.35, 0.0001), 2.1);

        vec3 voidCol = vec3(0.004, 0.007, 0.02);
        vec3 cyanNebula = vec3(0.018, 0.095, 0.22);
        vec3 violetNebula = vec3(0.085, 0.028, 0.19);
        vec3 indigoCore = vec3(0.025, 0.05, 0.15);

        vec3 col = voidCol;
        col += indigoCore * band * 0.48;
        col += cyanNebula * smoothstep(0.32, 0.88, n1) * (0.35 + 0.65 * band);
        col += violetNebula * smoothstep(0.36, 0.9, n2) * (0.3 + 0.55 * band);
        col += vec3(0.05, 0.14, 0.28) * ridge * band * 0.42;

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
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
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
        gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 1.2, 26.0);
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

        float core = exp(-d * d * 8.0);
        float halo = pow(max(1.0 - d, 0.0001), 2.4) * 0.45;
        float alpha = (core + halo) * vTwinkle;
        vec3 col = vColor * (0.85 + core * 0.9) * vTwinkle;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
}
