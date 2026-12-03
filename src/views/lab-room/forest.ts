import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import * as THREE from 'three'

export async function creatForest(scene: THREE.Scene) {
  try {
    const loader = new GLTFLoader()
    const dracoLoader = new DRACOLoader()
    // 模型用了 KHR_draco_mesh_compression，没有解码器会直接报错
    // 解码器从 node_modules/three/examples/jsm/libs/draco/ 拷到了 public/draco/
    dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`)
    loader.setDRACOLoader(dracoLoader)
    loader.setPath(`${import.meta.env.BASE_URL}3dModel/`)
    loader.load(
      'forest_house.glb',
      (model) => {
        model.scene.position.x = 0
        model.scene.position.z = -5
        model.scene.position.y = 0
        console.log('model:', model)
        scene.add(model.scene)
      },
      undefined,
      (error) => {
        console.error('森林模型加载失败:', error)
      },
    )
  } catch (error) {
    console.error('Failed to load model:', error)
  }
}
