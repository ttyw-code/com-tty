// 磁流体高度场的 GPU 步进（ping-pong RGBA16F）。
// R = h 液面高度，G = v 垂直速度，B = a 搅动（磨损度），A = rp 细涟漪
// 物理量沿用 brandon.wtf 那套“屏幕高度”单位：y ∈ [0,1]，x ∈ [0,aspect]。
precision highp float;

uniform sampler2D uState;
uniform vec2 uSimSize;
uniform float uDt;

// 指针：位置是 uv（原点左下），速度单位是 屏幕高度 / 秒（x 向右、y 向上）
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uGrip;
uniform float uPressed;
uniform float uAspect;

varying vec2 vUv;

const float FLOOR_H = -0.62;
const float CEIL_H = 1.7;

void main() {
  vec2 cell = 1.0 / uSimSize;
  vec4 s = texture2D(uState, vUv);
  vec4 sL = texture2D(uState, vUv - vec2(cell.x, 0.0));
  vec4 sR = texture2D(uState, vUv + vec2(cell.x, 0.0));
  vec4 sD = texture2D(uState, vUv - vec2(0.0, cell.y));
  vec4 sU = texture2D(uState, vUv + vec2(0.0, cell.y));

  float h = s.r;
  float v = s.g;
  float a = s.b;
  float rp = s.a;

  // 网格分辨率对齐参考实现的 ~173 格/屏高，物理常数随分辨率平方缩放
  float gs = uSimSize.y / 173.0;
  float gs2 = gs * gs;
  float c2 = 420.0 * gs2;
  float nu = 11.0 * gs2;
  float Da = 3.0 * gs2;

  float lapH = sL.r + sR.r + sD.r + sU.r - 4.0 * h;
  float lapV = sL.g + sR.g + sD.g + sU.g - 4.0 * v;
  float lapA = sL.b + sR.b + sD.b + sU.b - 4.0 * a;
  float lapR = sL.a + sR.a + sD.a + sU.a - 4.0 * rp;

  float vAdd = 0.0;
  float aAdd = 0.0;
  float rAdd = 0.0;

  if (uGrip > 0.01) {
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    vec2 P = vec2(uPointer.x * uAspect, uPointer.y);
    vec2 pv = uPointerVel;
    float raw = length(pv);
    float sp = min(raw, 3.2);
    vec2 udir = raw > 1e-5 ? pv / raw : vec2(0.0);

    // 已经磨薄的区域，有效半径略微变宽
    float aPtr = texture2D(uState, uPointer).b;
    float wide = clamp((aPtr - 0.5) / 0.7, 0.0, 1.0);
    // 尽量窄的划痕：基础半径约为屏幕高度的 1.7%，快速划动略宽
    float R = (0.017 + 0.007 * min(sp / 2.0, 1.0)) * (1.0 + 0.45 * wide);
    float R2 = max(R * R, 1e-6);

    // 快速划过时沿路径拆成最多 6 个采样，避免中间断档
    float nF = clamp(ceil(raw * uDt / max(0.45 * R, 1e-4)), 1.0, 6.0);
    float sub = uDt / nF;
    float depth = -(0.14 + 0.08 * min(sp / 1.5, 1.0));
    float rimH = 0.06 + 0.20 * min(sp / 1.5, 1.0);
    float speedAg = max(sp - 0.25, 0.0);
    float kAg =
      (uPressed > 0.5 ? 5.4 : 3.9) * pow(speedAg, 1.5) * uGrip * sub;
    float kRip = 150.0 * sp * sp * uGrip * sub * 0.12;

    for (int k = 0; k < 6; k++) {
      if (float(k) >= nF) break;
      float back = 1.0 - (float(k) + 1.0) / nF;
      vec2 dq = q - (P - pv * uDt * back);
      float r2 = dot(dq, dq);
      float w = exp(-r2 / R2);
      if (w < 0.0005) continue;

      // 擦得越多，目标沟槽越深；只往下压，不把液体往已经擦开的地方拖回来
      float worn = clamp((a - 0.55) * 2.0, 0.0, 1.0);
      float tgt = depth - 0.52 * worn;

      float dv = 0.0;
      if (tgt < h) {
        dv += (230.0 + 640.0 * min(sp, 3.0)) * uGrip * sub * w * (tgt - h);
      }
      if (h > -0.30 && a < 0.9) {
        // 两侧堆起一圈液堤
        float rr = 1.75 * R;
        float dr = sqrt(r2) - rr;
        float iw2 = 1.0 / (0.55 * R * 0.55 * R);
        dv += 110.0 * uGrip * sub * exp(-dr * dr * iw2) * (rimH - h);
        // 按速度平方推一个船头波
        float ahead = dot(dq, udir);
        if (ahead > 0.0) {
          dv += (130.0 * sp * sp * uGrip * sub / R) * w * ahead;
        }
      }
      vAdd += dv;

      if (kAg > 0.0) {
        aAdd += kAg * w;
      }
      if (kRip > 0.0) {
        rAdd -= kRip * exp(-r2 / (0.32 * R * 0.32 * R));
      }
    }
  }

  // 速度步进：波方程 + 阻尼 + 一点粘性
  float hold = a <= 0.5 ? 1.0 : a >= 1.1 ? 0.1 : 1.0 - (a - 0.5) * 1.5;
  float damp = exp(-41.0 * uDt);
  float vn = (v + vAdd + uDt * (c2 * lapH * hold + nu * lapV)) * damp;

  float hn = h + uDt * vn;
  if (hn < FLOOR_H) {
    hn = FLOOR_H;
    if (vn < 0.0) vn = 0.0;
  } else if (hn > CEIL_H) {
    hn = CEIL_H;
    if (vn > 0.0) vn = 0.0;
  }

  // 搅动扩散 + 缓慢衰减（约 3.6s 时间常数）
  float aDec = exp(-uDt / 3.6);
  float an = clamp((a + uDt * Da * lapA) * aDec + aAdd, 0.0, 1.5);

  // 细涟漪能量：扩散 + 快衰减（显式扩散系数要满足 CFL）
  float rn = (rp + uDt * c2 * 0.025 * lapR) * exp(-3.2 * uDt) + rAdd;
  rn = clamp(rn, -1.1, 1.1);

  gl_FragColor = vec4(hn, vn, an, rn);
}
