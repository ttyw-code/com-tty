  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 modelMatrix;
  uniform float uTime;
  uniform vec2 uFrequency;

  attribute vec3 position;
  attribute float aRandom;
  attribute vec2 uv;


  varying float vRandom;
  varying vec2 vUv;
  varying float vElevation;

  void main()
  {

    vec4 pPosition = modelMatrix * vec4(position, 1.0);
    // float elevation = sin(pPosition.x * uFrequency.x - uTime) * 0.2 + sin(pPosition.y * uFrequency.y - uTime) * 0.1;
    // pPosition.z += elevation;
    gl_Position = projectionMatrix * viewMatrix * pPosition;

    vRandom = aRandom;
    vUv = uv;
    // vElevation = elevation;
  }