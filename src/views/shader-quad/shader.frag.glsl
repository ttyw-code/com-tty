precision mediump float;

uniform vec3 uColor;
uniform sampler2D uTexture;
uniform vec3 uDepthColor;
uniform vec3 uSurfaceColor;
uniform float uColorMultiplier;
uniform float uColorOffset;

varying float vRandom;
varying vec2 vUv;
varying float vElevation;
varying float vTime;
varying vec2 vResolution;

float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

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
  // float czValue = X * Y + X1 * Y1;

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
  //   float squere1 = step(0.2,max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5)));
  //   float squere2 = 1.0 - step(0.3,max(abs(clvUv.x - 0.5), abs(clvUv.y - 0.5)));

  // float czValue = squere1 * squere2;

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
  // float cc = length(clvUv - 0.5);
  // float cc = min(vResolution.x * 0.0001 - vResolution.y * 0.0001, vResolution.y * 0.0001);

  //exp22:
  // vec2 uv = gl_FragCoord.xy / vResolution;
  // vec3 col = vec3(uv.x, uv.y, 1.0 - uv.x);

  // gl_FragColor = vec4(col, 1.0);

  //exp23:
  // vec3 c;
  // float l, z = vTime;
  // for(int i = 0; i < 3; i++) {
  //   vec2 uv, p = gl_FragCoord.xy / vResolution;
  //   uv = p;
  //   p -= .5;
  //   p.x *= vResolution.x / vResolution.y;
  //   z += .07;
  //   l = length(p);
  //   uv += p / l * (sin(z) + 1.) * abs(sin(l * 9. - z - z));
  //   c[i] = .01 / length(mod(uv, 1.) - .5);
  // }



//exp24:
    // 宽高比校正后的中心坐标：短边是 [-1, 1]
  // vec2 p = (gl_FragCoord.xy * 2.0 - vResolution) / min(vResolution.x, vResolution.y);

  // // 每 4 秒滴一滴：t 是"这一滴已经过去多久"
  // float t = mod(vTime, 6.0);

  // float r = length(p) * 0.8;            // 到落点的距离

  // // ① 环：波峰位置 r = speed * t → 随时间向外走
  // float speed = 0.2;              // 扩散速度（单位：短边的一半 / 秒）
  // float freq = 50.0;             // 环的密度，越大越密
  // float wave = sin((r - t * speed) * freq);

  // // ② 波前：只有已经扩散到的范围内才有波纹
  // float front = 1.0 - smoothstep(t * speed - 0.6, t * speed, r);

  // // ③ 衰减：越远越弱 × 越久越弱
  // float fade = exp(-r * 1.0) * exp(-t * 1.1);

  // float h = wave * front * fade;

  // // 上色
  // vec3 deep = vec3(0.09, 0.1, 0.20);      // 深水底色
  // vec3 crest = vec3(0.95, 0.95, 0.95);      // 波峰偏亮蓝
  // vec3 col = deep + h * crest;
  // col += smoothstep(0.35, 0.55, h) * vec3(0.6, 0.85, 1.0) * 0.35;  // 一点高光

  // gl_FragColor = vec4(max(col, 0.0), 1.0);

  // elevation 在 ±uElevation 之间，乘完可能略超出 [0,1]，clamp 防止 mix 外推
  float mixNum = clamp((vElevation + uColorOffset) * uColorMultiplier, 0.0, 1.0);
  vec3 cc = mix(uSurfaceColor, uDepthColor, mixNum);
  gl_FragColor = vec4(cc, 1.0);

}
