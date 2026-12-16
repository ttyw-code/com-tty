import { describe, expect, it } from 'vitest'
import {
  carMaterials,
  getCarMaterial,
} from '../src/utils/3DUtils/threeMaterials'

describe('getCarMaterial', () => {
  it('按材质槽名匹配车漆与金属件', () => {
    expect(getCarMaterial('body color')).toBe(carMaterials.body)
    expect(getCarMaterial('Body Colour')).toBe(carMaterials.body)
    expect(getCarMaterial('chrome')).toBe(carMaterials.chrome)
    expect(getCarMaterial('tyre')).toBe(carMaterials.tyre)
  })

  it('glass lamp 优先于 glass，不会被当成车窗', () => {
    expect(getCarMaterial('glass lamp')).toBe(carMaterials.light)
    expect(getCarMaterial('glass')).toBe(carMaterials.glass)
  })

  it('匹配不上时退回默认材质', () => {
    expect(getCarMaterial('unknown slot')).toBeDefined()
  })
})
