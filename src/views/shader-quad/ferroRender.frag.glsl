// 磁流体的全屏渲染：高度场法线 + 解析摄影棚反射 / 薄膜干涉 + 被擦穿后的底层终端。
// 与 ferroSim.frag.glsl 共用同一张状态纹理：R=h, G=v, B=agitation, A=ripple。
precision highp float;

uniform sampler2D uState;
uniform sampler2D uUnderlay;
uniform vec2 uResolution;
uniform vec2 uSimSize;
uniform float uTime;
uniform float uAspect;

varying vec2 vUv;

const float PI = 3.14159265;
const float HS = 0.24;
const float FOLD_AMP = 0.022;
const float RIP_AMP = 0.014;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float line(float d, float w) {
  return exp(-(d * d) / (w * w));
}

float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// 缓慢起伏的折痕，让静止的液面也有体积和反光
float folds(vec2 p, float t) {
  float tt = t * 0.075;
  vec2 q = p * 1.15;
  q += 0.55 * vec2(sin(q.y * 1.3 + tt * 1.7), cos(q.x * 1.1 - tt * 1.3));
  q += 0.28 * vec2(sin(q.y * 2.7 - tt * 2.1), cos(q.x * 2.3 + tt * 1.9));
  return sin(q.x * 1.9 + tt) * cos(q.y * 1.7 - tt * 0.8);
}

// 双三次 B 样条查表（4 次双线性采样近似）：把 ~30k 格模拟纹理平滑成连续的曲面，
// 法线和擦穿边界才不会按网格出现一块块方形像素
vec4 cubicW(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4(x, y, z, 6.0 - x - y - z) / 6.0;
}

vec4 simSmooth(vec2 uv) {
  vec2 inv = 1.0 / uSimSize;
  uv = uv * uSimSize - 0.5;
  vec2 f = fract(uv);
  uv -= f;
  vec4 xc = cubicW(f.x);
  vec4 yc = cubicW(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 off = (c + vec4(xc.yw, yc.yw) / s) * inv.xxyy;
  float sx = s.x / (s.x + s.y);
  float sy = s.z / (s.z + s.w);
  return mix(
    mix(texture2D(uState, off.yw), texture2D(uState, off.xw), sx),
    mix(texture2D(uState, off.yz), texture2D(uState, off.xz), sx),
    sy
  );
}

// 屏幕空间高度场（单位取液面高度的世界尺度）
float heightAt(vec2 uv) {
  vec4 s = simSmooth(uv);
  vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);
  float h = s.r * HS;
  h += FOLD_AMP * folds(q * 1.6 + vec2(0.2, 0.1), uTime);
  h += s.a * RIP_AMP;
  // 搅动区多一层细碎的高频抖动，让金属像被搅浑一样闪
  h += 0.0010 * s.b * sin(q.x * 150.0 + q.y * 110.0 + uTime * 5.0);
  return h;
}

// 暗摄影棚的解析环境反射：灯带、柔光箱、轮廓光
vec3 env(vec3 r) {
  float down = smoothstep(0.0, 0.5, -r.y);
  r.y = abs(r.y);
  vec2 q = r.xz / max(r.y, 0.03);
  vec3 c = vec3(0.0016, 0.0017, 0.0022);
  c += vec3(0.012, 0.014, 0.021) * pow(1.0 - clamp(r.y, 0.0, 1.0), 6.0);
  float sb =
    1.0 - smoothstep(0.45, 1.0, length((q - vec2(0.0, -1.20)) / vec2(1.25, 0.62)));
  c += vec3(0.135, 0.142, 0.168) * sb * sb;

  // contour lights
  c += vec3(0.95, 0.97, 1.00) * line(sdBox(q - vec2(0.0, -0.52), vec2(1.5, 0.0)), 0.020);
  c += vec3(0.90, 0.94, 1.00) * 1.4 * line(sdBox(q - vec2(0.0, -1.95), vec2(1.9, 0.0)), 0.040);
  c += vec3(1.00, 0.96, 0.90) * 1.3 * line(sdBox(q - vec2(-1.30, -1.20), vec2(0.0, 0.62)), 0.028);
  c += vec3(0.88, 0.93, 1.00) * 1.3 * line(sdBox(q - vec2(1.30, -1.20), vec2(0.0, 0.62)), 0.028);
  // 本地机位偏平视时反射落在 q.y > 0 一侧：加几条长灯带和竖灯，让静止液面的褶皱也能扫出金属高光
  c += vec3(0.92, 0.96, 1.00) * 1.15 * line(sdBox(q - vec2(0.0, 1.02), vec2(1.9, 0.0)), 0.032);
  c += vec3(0.86, 0.92, 1.00) * 1.3 * line(sdBox(q - vec2(0.0, 1.34), vec2(1.9, 0.0)), 0.05);
  c += vec3(1.00, 0.93, 0.84) * 1.5 * line(sdBox(q - vec2(-0.58, 1.10), vec2(0.0, 0.55)), 0.055);
  c += vec3(0.80, 0.90, 1.00) * 1.5 * line(sdBox(q - vec2(0.62, 1.10), vec2(0.0, 0.55)), 0.055);

  // key lights
  c += vec3(1.00, 0.98, 0.95) * 0.75 *
       (1.0 - smoothstep(0.0, 0.70, sdBox(q - vec2(0.0, 1.55), vec2(1.7, 0.45))));
  vec2 sp = q - vec2(-0.75, 0.30);
  c += vec3(1.00, 0.97, 0.93) * 2.2 * exp(-dot(sp, sp) / 0.035);
  c += vec3(0.78, 0.86, 1.00) * 3.4 * line(sdBox(q - vec2(2.9, -0.7), vec2(0.05, 1.8)), 0.26);
  c += vec3(1.00, 0.90, 0.80) * 2.6 * line(sdBox(q - vec2(-3.1, -0.5), vec2(0.04, 1.6)), 0.26);
  c += vec3(0.90, 0.93, 1.00) * 2.6 * line(sdBox(q - vec2(0.0, -4.6), vec2(2.8, 0.06)), 0.34);

  float back = smoothstep(0.03, 0.07, r.y) *
               (1.0 - smoothstep(0.10, 0.20, r.y)) *
               smoothstep(0.1, 0.8, -r.z / max(length(r.xz), 0.001));
  c += vec3(0.80, 0.86, 1.00) * 1.6 * back;
  return c * mix(1.0, 0.30, down);
}

// 棱镜色散：每条带中心白、边缘散成彩色，沿波峰走
vec3 prism(vec3 r) {
  vec2 q = r.xz / max(r.y, 0.2);
  vec3 off = vec3(-0.62, 0.0, 0.62);
  vec3 k = vec3(0.97, 1.0, 1.03);
  float u1 = dot(q, vec2(0.80, 0.60)) + 0.35;
  float u2 = dot(q, vec2(-0.55, 0.84)) - 0.9;
  vec3 b1 = pow(0.5 + 0.5 * cos(u1 * 4.6 * k + off), vec3(6.0));
  vec3 b2 = pow(0.5 + 0.5 * cos(u2 * 6.2 * k - off), vec3(8.0));
  vec3 c = b1 + 0.75 * b2;
  return mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.82);
}

// 双光束薄膜干涉：膜厚 d (nm)，折射率 1.4
vec3 thinFilm(float cosI, float d) {
  float sinT2 = (1.0 - cosI * cosI) / (1.4 * 1.4);
  float opd = 2.0 * 1.4 * d * sqrt(max(1.0 - sinT2, 0.0));
  return 0.5 + 0.5 * cos(6.2831853 * opd / vec3(650.0, 532.0, 450.0) + PI);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);

  vec4 st = simSmooth(uv);
  float rawH = st.r;
  float agRaw = st.b;

  // 法线：屏幕空间中心差分，步长放宽到约 3 个屏显像素，避免单格线性梯度带来方格感
  float e = 0.0034;
  float h0 = heightAt(uv);
  float hx1 = heightAt(uv + vec2(e / uAspect, 0.0));
  float hx0 = heightAt(uv - vec2(e / uAspect, 0.0));
  float hy1 = heightAt(uv + vec2(0.0, e));
  float hy0 = heightAt(uv - vec2(0.0, e));
  float dHdx = (hx1 - hx0) / (2.0 * e);
  float dHdz = (hy1 - hy0) / (2.0 * e);
  // 0.5 ≈ 屏幕单位到液面世界 xz 的投影缩放
  vec3 n = normalize(vec3(-dHdx * 1.12, 1.0, -dHdz * 1.12));

  vec3 V = normalize(vec3(-q.x * 0.42, 0.94, 1.0 + q.y * 0.22));
  vec3 R = reflect(-V, n);
  float nv = clamp(dot(n, V), 0.001, 1.0);
  float slope = length(n.xz) / max(n.y, 0.05);

  // 静止是黑铬；越搅动越亮、越像镜面，并长出油膜虹彩
  float ag = smoothstep(0.04, 0.75, agRaw);
  float f0 = mix(0.035 + 0.30 * 0.15, 0.84, ag);
  float fres = f0 + (1.0 - f0) * pow(1.0 - nv, 5.0);
  vec3 film = thinFilm(nv, 250.0 + 1150.0 * slope + 380.0 * agRaw);
  film = film / max(max(film.r, film.g), max(film.b, 0.45));
  float bend = smoothstep(0.02, 0.30, slope);

  vec3 liquid = env(R) * fres * mix(vec3(1.0), film, 0.6 * ag * 0.27 * bend);
  liquid += prism(R) * mix(vec3(1.0), film, 0.70) * ag * 0.27 * 0.95 * bend;
  liquid += vec3(0.0035, 0.0045, 0.006) * (0.55 + 0.45 * n.y);

  // 被擦穿的区域：混合到玻璃下的底层内容
  float cover = smoothstep(-0.56, -0.40, rawH);
  if (cover < 0.999) {
    float bare = 1.0 - cover;
    vec3 under = texture2D(uUnderlay, uv).rgb;

    // 扫描线 + 玻璃环境反光
    under *= 0.86 + 0.14 * sin(uv.y * uResolution.y * 1.9);
    under += env(reflect(-V, vec3(0.0, 1.0, 0.0))) * 0.035;

    // 搅动留下的油膜污迹
    float res = smoothstep(0.15, 1.0, agRaw);
    float st1 = 0.5 + 0.5 *
                sin(q.x * 55.0 + q.y * 33.0 + 2.2 * sin(q.y * 41.0 - q.x * 27.0));
    vec3 smear = thinFilm(0.8, 150.0 + 260.0 * st1);
    under *= mix(vec3(1.0), 0.60 + 0.65 * smear, 0.28 * res);
    under += smear * 0.012 * res;

    // 残留的小液珠
    vec2 bc = q * 64.0;
    vec2 bi = floor(bc);
    vec2 bf = fract(bc);
    if (hash21(bi + 7.3) < 0.20) {
      vec2 ctr = 0.25 + 0.5 * vec2(hash21(bi + 1.7), hash21(bi + 4.1));
      float rad = 0.035 + 0.075 * hash21(bi + 9.9);
      vec2 dl = (bf - ctr) / max(rad, 1e-4);
      float d = length(dl);
      if (d < 1.0) {
        vec2 hl = dl - vec2(-0.35, -0.35);
        vec3 bead = vec3(0.004) +
                    vec3(0.90, 0.95, 1.0) * 0.9 * exp(-dot(hl, hl) / 0.03) +
                    vec3(0.25, 0.28, 0.32) * 0.35 * pow(d, 6.0);
        float beadA = (1.0 - smoothstep(0.8, 1.0, d)) * bare;
        under = mix(under, bead, beadA);
      }
    }

    // 液体边缘投在玻璃上的软阴影
    float hNear = texture2D(uState, uv + vec2(-0.010, 0.014)).r;
    under *= 1.0 - 0.55 * smoothstep(-0.50, -0.25, hNear);

    // 最后薄薄一层油的薄膜色
    vec3 skin = thinFilm(nv, 90.0 + 620.0 * cover);
    vec3 glassCol = under * bare * mix(skin * 1.3, vec3(1.0), bare);

    liquid = mix(glassCol, liquid, cover);
  }

  vec2 vp = q * vec2(1.0, 1.6);
  liquid *= 1.0 - 0.22 * dot(vp, vp);
  liquid = aces(liquid * 1.5);
  liquid = pow(liquid, vec3(1.0 / 2.2));
  liquid += (hash21(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) / 255.0;

  gl_FragColor = vec4(liquid, 1.0);
}
