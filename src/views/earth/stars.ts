import * as THREE from 'three'

interface Stars {
  group: THREE.Group
  update: (delta: number) => void
}

export async function createStars(): Promise<Stars> {
  const textureLoader = new THREE.TextureLoader()
  let star: THREE.Texture | null = null
  try {
    star = await textureLoader.loadAsync(
      `${import.meta.env.BASE_URL}textures/particle_spark.png`,
    )
  } catch (error) {
    // 星点贴图挂了就退化成纯白方点，星空不至于整个没有
    console.error('load star sprite failed:', error)
  }

  const starsGeometry = new THREE.BufferGeometry()
  const starsMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.4,
    sizeAttenuation: true,
  })
  starsMaterial.transparent = true
  starsMaterial.map = star
  // starsMaterial.alphaTest = 0.001
  starsMaterial.depthWrite = false
  const starsCount = 50000
  const positions = new Float32Array(starsCount * 3)
  for (let i = 0; i < starsCount * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 200
  }
  starsGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions, 3),
  )

  const stars = new THREE.Points(starsGeometry, starsMaterial)
  // scene.add(stars);
  function update(delta: number) {
    for (let j = 0; j < starsCount; j++) {
      const i3 = j * 3
      const x = starsGeometry.attributes.position.array[i3]
      starsGeometry.attributes.position.array[i3 + 1] = Math.sin(delta + x)
    }
    starsGeometry.attributes.position.needsUpdate = true
  }

  return {
    group: new THREE.Group().add(stars),
    update: update,
  }
}
