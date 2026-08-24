Texture2D<float4> sourceTexture : register(t0);
SamplerState sourceSampler : register(s0);

cbuffer SimulationUniforms : register(b0) {
    float4 matrixRow0;
    float4 matrixRow1;
    float4 matrixRow2;
    int colorMode;
    int fieldMode;
    float strength;
    float blurRadius;
    float contrastReduction;
    float brightnessReduction;
    float saturationReduction;
    float glare;
    float cataract;
    float fieldSize;
    float fieldOpacity;
    float fieldFeather;
    float fieldCenterX;
    float fieldCenterY;
    float sourceWidth;
    float sourceHeight;
    float globalOffsetX;
    float globalOffsetY;
    float globalScaleX;
    float globalScaleY;
    float globalAspect;
    float3 padding;
    float sourceOffsetX;
    float sourceOffsetY;
    float sourceScaleX;
    float sourceScaleY;
};

struct VertexOutput {
    float4 position : SV_Position;
    float2 uv : TEXCOORD0;
};

VertexOutput vertexMain(uint vertexID : SV_VertexID) {
    const float2 positions[3] = { float2(-1.0, -1.0), float2(3.0, -1.0), float2(-1.0, 3.0) };
    const float2 coordinates[3] = { float2(0.0, 1.0), float2(2.0, 1.0), float2(0.0, -1.0) };
    VertexOutput output;
    output.position = float4(positions[vertexID], 0.0, 1.0);
    output.uv = coordinates[vertexID];
    return output;
}

float3 srgbToLinear(float3 value) {
    return lerp(value / 12.92, pow((value + 0.055) / 1.055, 2.4), step(0.04045, value));
}

float3 linearToSrgb(float3 value) {
    value = saturate(value);
    return lerp(value * 12.92, 1.055 * pow(value, 1.0 / 2.4) - 0.055, step(0.0031308, value));
}

float luminance(float3 value) {
    return dot(value, float3(0.2126, 0.7152, 0.0722));
}

float3 sampleLinear(float2 uv) {
    return srgbToLinear(sourceTexture.Sample(sourceSampler, saturate(uv)).rgb);
}

float3 blurredSample(float2 uv) {
    if (blurRadius < 0.01) return sampleLinear(uv);
    float2 texel = float2(1.0 / max(sourceWidth, 1.0), 1.0 / max(sourceHeight, 1.0));
    float2 distance = texel * min(blurRadius, 24.0);
    float3 result = sampleLinear(uv) * 0.227027;
    result += sampleLinear(uv + float2(distance.x, 0.0)) * 0.158108;
    result += sampleLinear(uv - float2(distance.x, 0.0)) * 0.158108;
    result += sampleLinear(uv + float2(0.0, distance.y)) * 0.158108;
    result += sampleLinear(uv - float2(0.0, distance.y)) * 0.158108;
    result += sampleLinear(uv + distance * 0.5) * 0.035635;
    result += sampleLinear(uv - distance * 0.5) * 0.035635;
    result += sampleLinear(uv + float2(distance.x, -distance.y) * 0.5) * 0.035635;
    result += sampleLinear(uv + float2(-distance.x, distance.y) * 0.5) * 0.035635;
    return result;
}

float3 glareSample(float2 uv) {
    if (glare < 0.01) return float3(0.0, 0.0, 0.0);
    float2 texel = float2(1.0 / max(sourceWidth, 1.0), 1.0 / max(sourceHeight, 1.0));
    float2 distance = texel * lerp(6.0, 28.0, glare);
    float3 neighborhood = float3(0.0, 0.0, 0.0);
    neighborhood += sampleLinear(uv + float2(distance.x, 0.0));
    neighborhood += sampleLinear(uv - float2(distance.x, 0.0));
    neighborhood += sampleLinear(uv + float2(0.0, distance.y));
    neighborhood += sampleLinear(uv - float2(0.0, distance.y));
    neighborhood += sampleLinear(uv + distance);
    neighborhood += sampleLinear(uv - distance);
    neighborhood += sampleLinear(uv + float2(distance.x, -distance.y));
    neighborhood += sampleLinear(uv + float2(-distance.x, distance.y));
    return max(neighborhood / 8.0 - 0.42, 0.0);
}

float3 applyColorModel(float3 color) {
    if (colorMode == 1) {
        float gray = luminance(color);
        return lerp(color, float3(gray, gray, gray), strength);
    }
    if (colorMode == 2) {
        float blueCone = dot(color, float3(0.02, 0.08, 0.90));
        return lerp(color, float3(blueCone, blueCone, blueCone), strength);
    }
    return float3(dot(matrixRow0.xyz, color), dot(matrixRow1.xyz, color), dot(matrixRow2.xyz, color));
}

float3 applyVisualField(float3 color, float2 uv) {
    if (fieldMode == 0) return color;
    float2 globalUV = float2(globalOffsetX, globalOffsetY) + uv * float2(globalScaleX, globalScaleY);
    float2 delta = globalUV - float2(fieldCenterX, fieldCenterY);
    delta.x *= max(globalAspect, 0.01);
    float distanceFromCenter = length(delta);
    float edge = smoothstep(fieldSize, fieldSize + fieldFeather, distanceFromCenter);
    float center = 1.0 - edge;
    float gray = luminance(color);
    if (fieldMode == 1) return color * (1.0 - edge * fieldOpacity);
    if (fieldMode == 2) return lerp(color, float3(gray * 0.45, gray * 0.45, gray * 0.45), edge * fieldOpacity);
    if (fieldMode == 3) return lerp(color, float3(gray * 0.35, gray * 0.35, gray * 0.35), center * fieldOpacity);
    return color * (1.0 - center * fieldOpacity);
}

float4 fragmentMain(VertexOutput input) : SV_Target {
    float2 sourceUV = float2(sourceOffsetX, sourceOffsetY) + input.uv * float2(sourceScaleX, sourceScaleY);
    float3 color = blurredSample(sourceUV);
    color = applyColorModel(color);
    float gray = luminance(color);
    color = lerp(color, float3(gray, gray, gray), saturationReduction);
    color = lerp(color, float3(0.21404114, 0.21404114, 0.21404114), contrastReduction);
    color *= 1.0 - brightnessReduction;
    color *= float3(1.0, 1.0 - 0.18 * cataract, 1.0 - 0.48 * cataract);
    color = lerp(color, float3(0.78, 0.78, 0.78), cataract * 0.22);
    color += glareSample(sourceUV) * glare * float3(1.0, 0.96, 0.86);
    color = applyVisualField(color, input.uv);
    return float4(linearToSrgb(color), 1.0);
}
