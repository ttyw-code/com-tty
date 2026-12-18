precision highp float;

attribute vec3 position;
attribute vec2 uv;

varying vec2 vUv;

void main() {
  vUv = uv;
  // 全屏 quad：position.xy 本来就在 [-1, 1] 的裁剪空间，不需要相机矩阵
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
