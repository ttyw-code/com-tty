// import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
// import * as THREE from 'three'

// export async function creatForest(scene: THREE.Scene) {
//     try {

//         const loader = new GLTFLoader()
//         const dracoLoader = new DRACOLoader();
//         loader.setDRACOLoader(dracoLoader);

//         // console.log(`../../../3dModel/forest_house.glb`)
//         loader.setPath(`${import.meta.env.BASE_URL}3dModel/`)
//         loader.load('forest_house.glb', (md) => {
//             console.log("md:", md);

//         })

//         // forest.updateMatrixWorld(true)

//         // // 按包围盒归位：水平居中、底面正好落在网格上
//         // const box = new THREE.Box3().setFromObject(forest)
//         // const center = box.getCenter(new THREE.Vector3())
//         // forest.position.x -= center.x
//         // forest.position.z -= center.z
//         // forest.position.y -= box.min.y

//         // scene.add(forest)
//     } catch (error) {
//         console.error('Failed to load OBJ model:', error)
//     }
// }
