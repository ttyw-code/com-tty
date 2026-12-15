  uniform float uTime;
  uniform vec2 uResolution;

  attribute vec3 position;
  attribute vec2 uv;

  varying float vRandom;
  varying vec2 vUv;
  varying float vElevation;
  varying float vTime;
  varying vec2 vResolution;

  void main()
  {
    // 全屏 quad 的关键：不乘任何相机矩阵。
    // PlaneGeometry(2, 2) 的 position.xy 正好落在 [-1, 1]，直接当裁剪空间坐标输出，
    // 屏幕多大它就铺多大，跟相机位置 / fov / 窗口比例都没关系。
    gl_Position = vec4(position.xy, 0.0, 1.0);

    vUv = uv;
    vTime = uTime;
    vResolution = uResolution;
  }
