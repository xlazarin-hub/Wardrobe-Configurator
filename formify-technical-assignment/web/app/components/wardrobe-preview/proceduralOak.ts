import { Color, MeshPhysicalMaterial } from "three";

// Mirrored in the Unity project's Assets/Shaders/ProceduralOak.shader.
const oakShaderFunctions = /* glsl */ `
float oakHash(vec2 point) {
  vec3 p = fract(point.xyx * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float oakNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 t = fract(point);
  t = t * t * (3.0 - 2.0 * t);
  return mix(
    mix(oakHash(cell), oakHash(cell + vec2(1.0, 0.0)), t.x),
    mix(oakHash(cell + vec2(0.0, 1.0)), oakHash(cell + vec2(1.0, 1.0)), t.x),
    t.y
  );
}

float sampleOak(vec3 meters) {
  float across = meters.x + 0.65 * meters.z;
  float along = meters.y;
  float wander = oakNoise(vec2(across * 7.0, along * 2.1))
               + 0.35 * oakNoise(vec2(across * 21.0, along * 6.0));
  float phase = across * 60.0 + 3.4 * wander;
  float rings = 0.5 + 0.5 * cos(6.2831853 * phase);
  rings = mix(rings, 0.5, smoothstep(0.18, 0.48, fwidth(phase)));
  float fibers = oakNoise(vec2(across * 240.0, along * 13.0));
  float tone = oakNoise(vec2(across * 19.0, along * 3.0));
  return clamp(0.34 * rings + 0.18 * fibers + 0.48 * tone, 0.0, 1.0);
}

vec3 oakReliefNormal(vec3 surfacePosition, vec3 surfaceNormal, vec3 meters) {
  vec2 pores = vec2((meters.x + 0.65 * meters.z) * 85.0, meters.y * 11.0);
  float height = 0.00028 * oakNoise(pores);
  vec2 footprint = fwidth(pores);
  float detail = 1.0 - smoothstep(0.35, 1.1, max(footprint.x, footprint.y));
  vec2 slope = vec2(dFdx(height), dFdy(height)) * detail;

  vec3 dx = dFdx(surfacePosition);
  vec3 dy = dFdy(surfacePosition);
  vec3 tangentX = cross(dy, surfaceNormal);
  vec3 tangentY = cross(surfaceNormal, dx);
  float determinant = dot(dx, tangentX);
  if (abs(determinant) < 1e-10) return surfaceNormal;

  vec3 gradient = (slope.x * tangentX + slope.y * tangentY) / determinant;
  return normalize(surfaceNormal - gradient);
}
`;

export function createOakMaterial(direction: "vertical" | "horizontal") {
  const material = new MeshPhysicalMaterial({
    roughness: 0.52,
    metalness: 0,
    clearcoatRoughness: 0.32,
  });
  const grainPosition = direction === "vertical" ? "vOakMeters" : "vOakMeters.yxz";

  material.onBeforeCompile = (shader) => {
    shader.uniforms.oakDark = { value: new Color("#795033") };
    shader.uniforms.oakLight = { value: new Color("#d5ac7b") };

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOakMeters;")
      .replace("#include <begin_vertex>", /* glsl */ `
        #include <begin_vertex>
        vec3 boardSize = vec3(
          length(modelMatrix[0].xyz),
          length(modelMatrix[1].xyz),
          length(modelMatrix[2].xyz)
        );
        vOakMeters = position * boardSize;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", /* glsl */ `
        #include <common>
        varying vec3 vOakMeters;
        uniform vec3 oakDark;
        uniform vec3 oakLight;
        ${oakShaderFunctions}
      `)
      .replace("#include <color_fragment>", /* glsl */ `
        #include <color_fragment>
        vec3 oakPosition = ${grainPosition};
        float oakGrain = sampleOak(oakPosition);
        diffuseColor.rgb *= mix(oakDark, oakLight, oakGrain);
      `)
      .replace("#include <roughnessmap_fragment>", /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (0.5 - oakGrain) * 0.28, 0.0, 1.0);
      `)
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        #include <normal_fragment_maps>
        normal = oakReliefNormal(-vViewPosition, normal, oakPosition);
      `);
  };

  material.customProgramCacheKey = () => `formify-oak-${direction}`;
  return material;
}
