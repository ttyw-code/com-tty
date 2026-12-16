#define PI  3.1415926535897932384626433832795

precision highp float;

uniform vec3 uDepthColor;
uniform vec3 uSurfaceColor;
uniform float uColorMultiplier;
uniform float uColorOffset;
uniform vec3 uColor;
uniform sampler2D uTexture;

varying float vRandom;
varying vec2 vUv;
varying float vElevation;
varying float vTime;
varying vec2 vResolution;

float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

vec2 rotate(vec2 uv, float rotation) {
  uv -= 0.5;
  uv = mat2(cos(rotation), -sin(rotation), sin(rotation), cos(rotation)) * uv;
  uv += 0.5;
  return uv;
}

// ---- Classic Perlin 2D（Gustavson 实现）----
vec4 mod289(vec4 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

vec2 fade(vec2 t) {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

// 输入任意 vec2，输出约 [-1, 1]
float cnoise(vec2 P) {
  vec4 Pi = floor(P.xyxy) + vec4(0.0, 0.0, 1.0, 1.0);
  vec4 Pf = fract(P.xyxy) - vec4(0.0, 0.0, 1.0, 1.0);
  Pi = mod289(Pi);

  vec4 ix = Pi.xzxz;
  vec4 iy = Pi.yyww;
  vec4 fx = Pf.xzxz;
  vec4 fy = Pf.yyww;

  vec4 i = permute(permute(ix) + iy);

  vec4 gx = 2.0 * fract(i * 0.0243902439) - 1.0; // 1/41
  vec4 gy = abs(gx) - 0.5;
  vec4 tx = floor(gx + 0.5);
  gx = gx - tx;

  vec2 g00 = vec2(gx.x, gy.x);
  vec2 g10 = vec2(gx.y, gy.y);
  vec2 g01 = vec2(gx.z, gy.z);
  vec2 g11 = vec2(gx.w, gy.w);

  vec4 norm = 1.79284291400159 - 0.85373472095314 *
    vec4(dot(g00, g00), dot(g01, g01), dot(g10, g10), dot(g11, g11));
  g00 *= norm.x;
  g01 *= norm.y;
  g10 *= norm.z;
  g11 *= norm.w;

  float n00 = dot(g00, vec2(fx.x, fy.x));
  float n10 = dot(g10, vec2(fx.y, fy.y));
  float n01 = dot(g01, vec2(fx.z, fy.z));
  float n11 = dot(g11, vec2(fx.w, fy.w));

  vec2 fade_xy = fade(Pf.xy);
  vec2 n_x = mix(vec2(n00, n01), vec2(n10, n11), fade_xy.x);
  return 2.3 * mix(n_x.x, n_x.y, fade_xy.y);
}
// ---- Classic Perlin 2D END----






void main() {
  vec2 clvUv = clamp(vUv, 0.0, 1.0);

  //exp1:
  // vec4 textureColor = texture2D(uTexture, vUv);
  // textureColor.rgb *= vElevation * 0.5 + 0.5;
  // gl_FragColor = textureColor; 

  //exp2:
  // gl_FragColor = vec4(vUv.x, vUv.y, vUv.x + vUv.y, vRandom);

  //exp3:
  // float czValue = mod(vUv.y * 10.0,1.0);

  //exp4:
    // float czValue = mod(vUv.y * 10.0,1.0);
    // czValue = step(0.9, czValue);

  //exp5:
  // float X = mod(vUv.x * 10.0, 1.0);
  // X = step(0.8, X);

  //  float Y = mod(vUv.y * 10.0, 1.0);
  // Y = step(0.8, Y);

  // float czValue = X + Y;

//exp6:
  // float X = mod(clvUv.x * 10.0, 1.0);
  // X = step(0.2, X);

  // float Y = mod(clvUv.y * 10.0, 1.0);
  // Y = step(0.8, Y);

  // float czValue = X * Y;

  //exp7:
  // float X = mod(clvUv.x * 10.0, 1.0);
  // X = step(0.4, X);

  // float Y = mod(clvUv.y * 10.0, 1.0);
  // Y = step(0.8, Y);

  // float X1 = mod(clvUv.x * 10.0, 1.0);
  // X1 = step(0.8, X1);

  // float Y1 = mod(clvUv.y * 10.0, 1.0);
  // Y1 = step(0.4, Y1);
  // float czValue = X * Y + X1 * Y1;

  //exp8:
  // float X = mod(clvUv.x * 10.0, 1.0);
  // X = step(0.4, X);

  // float Y = mod(clvUv.y * 10.0 , 1.0);
  // Y = step(0.8, Y);

  // float X1 = mod(clvUv.x * 10.0 , 1.0);
  // X1 = step(0.8, X1);

  // float Y1 = mod(clvUv.y * 10.0 , 1.0);
  // Y1 = step(0.4, Y1);
  // float cc = X * Y + X1 * Y1;

  //exp9:
  // float X = mod(clvUv.x * 10.0, 1.0);
  // X = step(0.4, X);

  // float Y = mod(clvUv.y * 10.0 + 0.2, 1.0);
  // Y = step(0.8, Y);

  // float X1 = mod(clvUv.x * 10.0 + 0.2, 1.0);
  // X1 = step(0.8, X1);

  // float Y1 = mod(clvUv.y * 10.0, 1.0);
  // Y1 = step(0.4, Y1);
  // float czValue = X * Y + X1 * Y1;

  //exp10:
  // float czValue = min(abs(clvUv.x - 0.5) , abs(clvUv.y - 0.5));

  //exp11:
  // float czValue = abs(clvUv.x - 0.5) + abs(clvUv.y - 0.5);

  //exp12:
  // float czValue = abs(clvUv.x - 0.5) * abs(clvUv.y - 0.5);

  //exp13:
  // float czValue = abs(clvUv.x - 0.5) - abs(clvUv.y - 0.5);

  //exp14:
  // float czValue = abs(clvUv.x - 0.5) / abs(clvUv.y - 0.5);

  //exp15:
  // float czValue = max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5));

  //exp16:
  // float czValue = step(0.2,max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5)));

  //exp17:
  //float squere1 = step(0.2,max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5)));
  //float squere2 = 1.0 - step(0.3,max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5)));

  // float cc = squere1 * squere2;

  //exp18:
  // float X = floor(clvUv.x * 10.0) / 10.0;
  // float Y = floor(clvUv.y * 10.0) / 10.0;
  // float cc = X * Y;

  //exp19:
  // float cc = random(clvUv + vTime * 0.1);

  //exp20:
  // float X = floor(clvUv.x * 10.0) / 10.0;
  // float Y = floor(clvUv.y * 10.0) / 10.0;
  // float cc = random(vec2(X, Y));

  //exp21:
  // float X = 0.015/distance(vec2(clvUv.x * 0.1+ 0.45, clvUv.y * 0.6 + 0.2), vec2(0.5, 0.5));
  // float Y = 0.015/distance(vec2(clvUv.y * 0.1+ 0.45, clvUv.x * 0.6 + 0.2), vec2(0.5, 0.5));
  // float cc = X * Y;

  //exp22:
  // vec2 nvUv = rotate(clvUv, 0.25 * PI);
  // float X = 0.015 / distance(vec2(nvUv.x * 0.1 + 0.45, nvUv.y * 0.6 + 0.2), vec2(0.5, 0.5));
  // float Y = 0.015 / distance(vec2(nvUv.y * 0.1 + 0.45, nvUv.x * 0.6 + 0.2), vec2(0.5, 0.5));
  // float cc = X * Y;

  //exp23:
  // float cc = 1.0 - step(distance(clvUv, vec2(0.5, 0.5)), 0.2);

  //exp24:
  // float cc = step(0.01, abs(distance(clvUv, vec2(0.5, 0.5)) - 0.25));

  //exp25:
  // vec2 waveUv = vec2(clvUv.x +sin(clvUv.y * 300.0) * 0.1, clvUv.y + sin(clvUv.x * 300.0) * 0.1);
  // float cc = 1.0 - step(0.01, abs(distance(waveUv, vec2(0.5, 0.5)) - 0.25));

  //exp26:
  // float angle = atan(clvUv.x - 0.5, clvUv.y - 0.5);
  // angle = (angle + PI) / (PI * 2.0);
  // angle *= 100.0;
  // float radius = 0.25 + sin(angle) * 0.02;
  // float cc = 1.0 - step(0.01, abs(distance(clvUv, vec2(0.5, 0.5)) - radius));

  //exp27:
  // float cc = 1.0 - step(0.1, sin(abs(cnoise(clvUv * 35.0))));

  // vec3 black = vec3(.6, 0.0, 0.0);
  // vec3 uvcolor = vec3(clvUv, 1.0);
  // cc = smoothstep(0.0, 1.0, cc);
  // vec3 finalColor = mix(black, uvcolor, cc); 

  //exp28:
  float mixNum = (vElevation + uColorOffset) * uColorMultiplier;
  vec3 cc = mix(uSurfaceColor, uDepthColor, mixNum);
  gl_FragColor = vec4(cc, 1.0);

}
