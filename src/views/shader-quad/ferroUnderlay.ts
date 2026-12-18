import * as THREE from 'three'

/** 生成 seed 固定的伪随机数，保证每次进入页面底层图案一致 */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function byteHex(rnd: () => number) {
  return Math.floor(rnd() * 256)
    .toString(16)
    .toUpperCase()
    .padStart(2, '0')
}

function drawUnderlay(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const rnd = seeded(0x7c00)

  // 深色玻璃底
  ctx.fillStyle = '#04090c'
  ctx.fillRect(0, 0, W, H)

  // 细网格
  ctx.strokeStyle = 'rgba(80, 225, 205, 0.055)'
  ctx.lineWidth = 1
  for (let x = 0; x <= W; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, H)
    ctx.stroke()
  }
  for (let y = 0; y <= H; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(W, y + 0.5)
    ctx.stroke()
  }

  // 中心的冷色辉光
  const glow = ctx.createRadialGradient(W / 2, 370, 20, W / 2, 370, 380)
  glow.addColorStop(0, 'rgba(36, 208, 186, 0.16)')
  glow.addColorStop(1, 'rgba(36, 208, 186, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // 顶部标题与分隔线
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  ctx.font = 'bold 15px "Courier New", ui-monospace, monospace'
  ctx.fillStyle = 'rgba(176, 255, 244, 0.9)'
  ctx.fillText('// GLASS FLOOR · TERMINAL 0x7C00', 44, 36)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255, 198, 112, 0.85)'
  ctx.fillText('PHASE: LIQUID CHROME', W - 44, 36)
  ctx.textAlign = 'left'
  ctx.strokeStyle = 'rgba(120, 235, 218, 0.22)'
  ctx.beginPath()
  ctx.moveTo(44, 64)
  ctx.lineTo(W - 44, 64)
  ctx.stroke()

  // 两侧十六进制 dump（被液体盖住时的环境纹理）
  ctx.font = '13px "Courier New", ui-monospace, monospace'
  ctx.fillStyle = 'rgba(100, 228, 208, 0.30)'
  for (let i = 0; i < 20; i++) {
    let line = ((0x7c00 + i * 16) & 0xffff)
      .toString(16)
      .toUpperCase()
      .padStart(4, '0')
    line += '  '
    for (let j = 0; j < 8; j++) line += byteHex(rnd) + ' '
    ctx.fillText(line, 44, 88 + i * 20)
    let rline = ((0xd400 + i * 16) & 0xffff)
      .toString(16)
      .toUpperCase()
      .padStart(4, '0')
    rline += '  '
    for (let j = 0; j < 8; j++) rline += byteHex(rnd) + ' '
    ctx.fillText(rline, W - 296, 88 + i * 20)
  }

  // 骷髅周围的刻度环
  const cx = W / 2
  const cy = 326
  ctx.save()
  ctx.strokeStyle = 'rgba(120, 240, 224, 0.24)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 9])
  ctx.beginPath()
  ctx.arc(cx, cy + 46, 238, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  for (let i = 0; i < 36; i++) {
    const an = (i / 36) * Math.PI * 2
    const r0 = 246
    const r1 = i % 3 === 0 ? 258 : 252
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(an) * r0, cy + 46 + Math.sin(an) * r0)
    ctx.lineTo(cx + Math.cos(an) * r1, cy + 46 + Math.sin(an) * r1)
    ctx.strokeStyle = 'rgba(120, 240, 224, 0.32)'
    ctx.stroke()
  }
  ctx.restore()

  // 中心骷髅（矢量线框：可辨识、不依赖字体）
  ctx.save()
  ctx.shadowColor = 'rgba(120, 255, 240, 0.75)'
  ctx.shadowBlur = 24
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(176, 255, 244, 0.95)'
  ctx.fillStyle = 'rgba(5, 26, 30, 0.94)'

  ctx.beginPath()
  ctx.moveTo(cx - 72, cy + 218)
  ctx.quadraticCurveTo(cx - 84, cy + 170, cx - 118, cy + 128)
  ctx.bezierCurveTo(cx - 178, cy + 74, cx - 188, cy - 54, cx - 122, cy - 112)
  ctx.bezierCurveTo(cx - 74, cy - 156, cx + 74, cy - 156, cx + 122, cy - 112)
  ctx.bezierCurveTo(cx + 188, cy - 54, cx + 178, cy + 74, cx + 118, cy + 128)
  ctx.quadraticCurveTo(cx + 84, cy + 170, cx + 72, cy + 218)
  ctx.lineTo(cx + 42, cy + 232)
  ctx.lineTo(cx - 42, cy + 232)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // 眼窝
  ctx.shadowBlur = 12
  for (const sgn of [-1, 1]) {
    ctx.save()
    ctx.translate(cx + sgn * 74, cy - 18)
    ctx.rotate(sgn * 0.16)
    ctx.beginPath()
    ctx.ellipse(0, 0, 50, 38, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#020a0c'
    ctx.fill()
    ctx.strokeStyle = 'rgba(176, 255, 244, 0.9)'
    ctx.lineWidth = 2.5
    ctx.stroke()
    // 眼窝里的琥珀色小瞳孔
    ctx.beginPath()
    ctx.arc(-sgn * 6, 4, 5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 198, 112, 0.85)'
    ctx.fill()
    ctx.restore()
  }

  // 鼻腔
  ctx.beginPath()
  ctx.moveTo(cx, cy + 58)
  ctx.lineTo(cx + 22, cy + 108)
  ctx.quadraticCurveTo(cx + 8, cy + 112, cx, cy + 98)
  ctx.quadraticCurveTo(cx - 8, cy + 112, cx - 22, cy + 108)
  ctx.closePath()
  ctx.fillStyle = '#020a0c'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150, 248, 235, 0.75)'
  ctx.lineWidth = 2
  ctx.stroke()

  // 牙床与牙齿
  ctx.strokeStyle = 'rgba(176, 255, 244, 0.88)'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(cx - 64, cy + 152)
  ctx.lineTo(cx + 64, cy + 152)
  ctx.stroke()
  ctx.lineWidth = 1.8
  for (let i = -2; i <= 2; i++) {
    const tx = cx + i * 24
    ctx.beginPath()
    ctx.moveTo(tx, cy + 152)
    ctx.lineTo(tx, cy + 213)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(cx - 64, cy + 152)
  ctx.lineTo(cx - 70, cy + 214)
  ctx.moveTo(cx + 64, cy + 152)
  ctx.lineTo(cx + 70, cy + 214)
  ctx.stroke()

  // 额头裂纹
  ctx.shadowBlur = 6
  ctx.strokeStyle = 'rgba(130, 240, 224, 0.5)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(cx - 42, cy - 120)
  ctx.lineTo(cx - 28, cy - 92)
  ctx.lineTo(cx - 40, cy - 66)
  ctx.stroke()
  ctx.restore()

  // 左下：磨损场读数
  ctx.font = '14px "Courier New", ui-monospace, monospace'
  ctx.fillStyle = 'rgba(170, 250, 238, 0.74)'
  ctx.fillText('WEAR FIELD', 44, 566)
  ctx.fillStyle = 'rgba(100, 228, 208, 0.25)'
  ctx.fillRect(44, 592, 230, 10)
  ctx.fillStyle = 'rgba(255, 198, 112, 0.85)'
  for (let i = 0; i < 7; i++) ctx.fillRect(47 + i * 22, 595, 14, 4)

  ctx.fillStyle = 'rgba(100, 228, 208, 0.42)'
  ctx.fillText('film n=1.4   250-1400 nm', 44, 622)
  ctx.fillText('raw h < -0.56 -> bare glass', 44, 646)
  ctx.fillText('agitation decay  3.6 s', 44, 670)

  // 右下：状态参数
  ctx.fillStyle = 'rgba(170, 250, 238, 0.74)'
  ctx.fillText('STATE', W - 296, 566)
  ctx.fillStyle = 'rgba(100, 228, 208, 0.42)'
  ctx.fillText('chrome f0 ......... 0.045', W - 296, 592)
  ctx.fillText('viscosity ......... 1.00', W - 296, 616)
  ctx.fillText('damping ........... 41/s', W - 296, 640)
  ctx.fillText('cells ............. 30k', W - 296, 664)

  // 底部提示
  ctx.textAlign = 'center'
  ctx.font = 'bold 16px "Courier New", ui-monospace, monospace'
  ctx.fillStyle = 'rgba(190, 255, 246, 0.78)'
  ctx.fillText('> hold and scrub to wear through the chrome_', W / 2, 742)
  ctx.textAlign = 'left'

  // 四角括号
  ctx.strokeStyle = 'rgba(120, 240, 224, 0.5)'
  ctx.lineWidth = 2
  const m = 22
  const arm = 26
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const px = sx > 0 ? m : W - m
    const py = sy > 0 ? m : H - m
    ctx.beginPath()
    ctx.moveTo(px + sx * arm, py)
    ctx.lineTo(px, py)
    ctx.lineTo(px, py + sy * arm)
    ctx.stroke()
  }
}

/** 被液态铬盖在下面的“玻璃终端”图层，擦穿后由渲染着色器按屏幕坐标采样 */
export function createFerroUnderlay() {
  const W = 1280
  const H = 800
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (ctx) drawUnderlay(ctx, W, H)

  const texture = new THREE.CanvasTexture(canvas)
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.generateMipmaps = false
  return texture
}
