import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createCosmicDomeMaterial, createStarfieldMaterial } from '../../shaders/cosmicBackdropShader'

const STAR_COUNT = 1800

const STAR_PALETTE = [
  new THREE.Color('#e0f2fe'),
  new THREE.Color('#bae6fd'),
  new THREE.Color('#c7d2fe'),
  new THREE.Color('#fde68a'),
  new THREE.Color('#f5d0fe'),
  new THREE.Color('#99f6e4'),
]

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

export function CosmicBackdrop() {
  const domeMeshRef = useRef<THREE.Mesh>(null)
  const starsRef = useRef<THREE.Points>(null)

  const domeMaterial = useMemo(() => createCosmicDomeMaterial(), [])
  const starMaterial = useMemo(() => createStarfieldMaterial(), [])

  const starGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const positions = new Float32Array(STAR_COUNT * 3)
    const sizes = new Float32Array(STAR_COUNT)
    const colors = new Float32Array(STAR_COUNT * 3)
    const phases = new Float32Array(STAR_COUNT)

    for (let i = 0; i < STAR_COUNT; i++) {
      const u = deterministicRand(i * 3 + 1)
      const v = deterministicRand(i * 3 + 2)
      const w = deterministicRand(i * 3 + 3)

      const theta = u * Math.PI * 2
      const phi = Math.acos(2 * v - 1)
      const radius = 115 + w * 175

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.85
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)

      const sizeBias = deterministicRand(i * 7 + 11)
      sizes[i] = sizeBias > 0.94 ? 3.4 + sizeBias * 2.1 : 1.05 + sizeBias * 1.8
      phases[i] = deterministicRand(i * 13 + 5)

      const c = STAR_PALETTE[i % STAR_PALETTE.length]
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    return geo
  }, [])

  useEffect(() => {
    return () => {
      domeMaterial.dispose()
      starMaterial.dispose()
      starGeometry.dispose()
    }
  }, [domeMaterial, starMaterial, starGeometry])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const domeMat = domeMeshRef.current?.material as THREE.ShaderMaterial | undefined
    const ptsMat = starsRef.current?.material as THREE.ShaderMaterial | undefined
    if (domeMat?.uniforms?.uTime) domeMat.uniforms.uTime.value = t
    if (ptsMat?.uniforms?.uTime) ptsMat.uniforms.uTime.value = t
  })

  return (
    <group>
      <mesh ref={domeMeshRef} material={domeMaterial} frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[320, 32, 24]} />
      </mesh>
      <points ref={starsRef} geometry={starGeometry} material={starMaterial} frustumCulled={false} renderOrder={-5} />
    </group>
  )
}
