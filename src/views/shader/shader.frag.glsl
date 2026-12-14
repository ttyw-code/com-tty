precision mediump float;

uniform vec3 uColor;
uniform sampler2D uTexture;

varying float vRandom;
varying vec2 vUv;
varying float vElevation;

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
  float X = mod(clvUv.x * 10.0, 1.0);
  X = step(0.8, X);

  float Y = mod(clvUv.y * 10.0, 1.0);
  Y = step(0.8, Y);

  float czValue = X * Y;

  gl_FragColor = vec4(czValue, czValue, czValue, 1.0);

}
