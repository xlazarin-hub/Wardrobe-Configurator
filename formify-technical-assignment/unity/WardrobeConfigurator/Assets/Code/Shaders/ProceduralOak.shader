Shader "Formify/Procedural Oak"
{
    Properties
    {
        _DarkOak ("Dark Oak", Color) = (0.47451, 0.31373, 0.2, 1)
        _LightOak ("Light Oak", Color) = (0.83529, 0.67451, 0.48235, 1)
        [ToggleUI] _HorizontalGrain ("Horizontal Grain", Float) = 0
        [ToggleUI] _UseOak ("Procedural Grain", Float) = 1
        _SolidColor ("Solid Color", Color) = (1, 1, 1, 1)
        _SolidSmoothness ("Solid Smoothness", Range(0, 1)) = 0.25
        _Metallic ("Metallic", Range(0, 1)) = 0
        _Coat ("Clear Coat", Range(0, 1)) = 0
    }

    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Opaque" "Queue" = "Geometry" }

        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        CBUFFER_START(UnityPerMaterial)
            float4 _DarkOak;
            float4 _LightOak;
            float _HorizontalGrain;
            float _UseOak;
            float4 _SolidColor;
            float _SolidSmoothness;
            float _Metallic;
            float _Coat;
        CBUFFER_END
        ENDHLSL

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode" = "UniversalForwardOnly" }

            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex OakVertex
            #pragma fragment OakFragment
            #pragma multi_compile_instancing
            #pragma multi_compile_fog
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile _ _ADDITIONAL_LIGHTS_VERTEX _ADDITIONAL_LIGHTS
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #pragma multi_compile_fragment _ _ADDITIONAL_LIGHT_SHADOWS
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION

            #define _CLEARCOAT 1
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes
            {
                float3 positionOS : POSITION;
                float3 normalOS : NORMAL;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
                float3 oakMeters : TEXCOORD2;
                half4 fogAndVertexLight : TEXCOORD3;
                UNITY_VERTEX_INPUT_INSTANCE_ID
                UNITY_VERTEX_OUTPUT_STEREO
            };

            Varyings OakVertex(Attributes input)
            {
                Varyings output = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_TRANSFER_INSTANCE_ID(input, output);
                UNITY_INITIALIZE_VERTEX_OUTPUT_STEREO(output);

                VertexPositionInputs vertex = GetVertexPositionInputs(input.positionOS);
                output.positionCS = vertex.positionCS;
                output.positionWS = vertex.positionWS;
                output.normalWS = TransformObjectToWorldNormal(input.normalOS);
                output.fogAndVertexLight = half4(ComputeFogFactor(vertex.positionCS.z),
                    VertexLighting(vertex.positionWS, output.normalWS));

                // Keep the grain in board-local meters even when a unit mesh is resized.
                float3x3 objectToWorld = (float3x3)GetObjectToWorldMatrix();
                float3 boardSize = float3(
                    length(mul(objectToWorld, float3(1, 0, 0))),
                    length(mul(objectToWorld, float3(0, 1, 0))),
                    length(mul(objectToWorld, float3(0, 0, 1)))
                );
                output.oakMeters = input.positionOS * boardSize;
                return output;
            }

            // Same grain function and parameters as the Three.js material.
            float OakHash(float2 coordinate)
            {
                float3 p = frac(coordinate.xyx * 0.1031);
                p += dot(p, p.yzx + 33.33);
                return frac((p.x + p.y) * p.z);
            }

            float OakNoise(float2 coordinate)
            {
                float2 cell = floor(coordinate);
                float2 t = frac(coordinate);
                t = t * t * (3.0 - 2.0 * t);
                return lerp(
                    lerp(OakHash(cell), OakHash(cell + float2(1.0, 0.0)), t.x),
                    lerp(OakHash(cell + float2(0.0, 1.0)), OakHash(cell + float2(1.0, 1.0)), t.x),
                    t.y
                );
            }

            float SampleOak(float3 meters)
            {
                float across = meters.x + 0.65 * meters.z;
                float along = meters.y;
                float wander = OakNoise(float2(across * 7.0, along * 2.1))
                             + 0.35 * OakNoise(float2(across * 21.0, along * 6.0));
                float phase = across * 60.0 + 3.4 * wander;
                float rings = 0.5 + 0.5 * cos(6.2831853 * phase);
                rings = lerp(rings, 0.5, smoothstep(0.18, 0.48, fwidth(phase)));
                float fibers = OakNoise(float2(across * 240.0, along * 13.0));
                float tone = OakNoise(float2(across * 19.0, along * 3.0));
                return saturate(0.34 * rings + 0.18 * fibers + 0.48 * tone);
            }

            float3 OakReliefNormal(float3 surfacePosition, float3 surfaceNormal, float3 meters)
            {
                float2 pores = float2((meters.x + 0.65 * meters.z) * 85.0, meters.y * 11.0);
                float height = 0.00028 * OakNoise(pores);
                float2 footprint = fwidth(pores);
                float detail = 1.0 - smoothstep(0.35, 1.1, max(footprint.x, footprint.y));
                float2 slope = float2(ddx(height), ddy(height)) * detail;

                float3 dx = ddx(surfacePosition);
                float3 dy = ddy(surfacePosition);
                float3 tangentX = cross(dy, surfaceNormal);
                float3 tangentY = cross(surfaceNormal, dx);
                float determinant = dot(dx, tangentX);
                if (abs(determinant) < 1e-10) return surfaceNormal;

                float3 gradient = (slope.x * tangentX + slope.y * tangentY) / determinant;
                return normalize(surfaceNormal - gradient);
            }

            half4 OakFragment(Varyings input) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_SETUP_STEREO_EYE_INDEX_POST_VERTEX(input);

                float3 normalWS = NormalizeNormalPerPixel(input.normalWS);
                SurfaceData surface = (SurfaceData)0;
                surface.albedo = _SolidColor.rgb;
                surface.smoothness = _SolidSmoothness;
                surface.metallic = _Metallic;
                surface.clearCoatMask = _Coat;
                surface.clearCoatSmoothness = _UseOak > 0.5 ? 0.68 : 0.76;
                if (_UseOak > 0.5)
                {
                    // Mirror the Unity axes back into the web material's board-local coordinates.
                    float3 boardMeters = input.oakMeters * float3(1, 1, -1);
                    float3 meters = _HorizontalGrain > 0.5 ? boardMeters.yxz : boardMeters;
                    float grain = SampleOak(meters);
                    surface.albedo = lerp(_DarkOak.rgb, _LightOak.rgb, grain);
                    surface.smoothness = 1.0 - saturate(0.52 + (0.5 - grain) * 0.28);
                    normalWS = OakReliefNormal(input.positionWS, normalWS, meters);
                }
                surface.normalTS = half3(0, 0, 1);
                surface.occlusion = 1;
                surface.alpha = 1;

                InputData lighting = (InputData)0;
                lighting.positionWS = input.positionWS;
                lighting.positionCS = input.positionCS;
                lighting.normalWS = normalWS;
                lighting.viewDirectionWS = GetWorldSpaceNormalizeViewDir(input.positionWS);
                #if defined(_MAIN_LIGHT_SHADOWS_SCREEN)
                    lighting.shadowCoord = ComputeScreenPos(TransformWorldToHClip(input.positionWS));
                #else
                    lighting.shadowCoord = TransformWorldToShadowCoord(input.positionWS);
                #endif
                lighting.fogCoord = input.fogAndVertexLight.x;
                lighting.vertexLighting = input.fogAndVertexLight.yzw;
                lighting.bakedGI = SampleSH(normalWS);
                lighting.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(input.positionCS);
                lighting.shadowMask = unity_ProbesOcclusion;

                half4 color = UniversalFragmentPBR(lighting, surface);
                color.rgb = MixFog(color.rgb, lighting.fogCoord);
                return color;
            }
            ENDHLSL
        }

        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode" = "ShadowCaster" }
            ZWrite On
            ZTest LEqual
            ColorMask 0

            HLSLPROGRAM
            #pragma vertex ShadowPassVertex
            #pragma fragment ShadowPassFragment
            #pragma multi_compile_instancing
            #pragma multi_compile_vertex _ _CASTING_PUNCTUAL_LIGHT_SHADOW
            #include "Packages/com.unity.render-pipelines.universal/Shaders/ShadowCasterPass.hlsl"
            ENDHLSL
        }

        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode" = "DepthOnly" }
            ZWrite On
            ColorMask R

            HLSLPROGRAM
            #pragma vertex DepthOnlyVertex
            #pragma fragment DepthOnlyFragment
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/Shaders/DepthOnlyPass.hlsl"
            ENDHLSL
        }
    }
    Fallback Off
}
