#include <metal_stdlib>
using namespace metal;

struct VertexOutput {
    float4 position [[position]];
    float2 uv;
};

struct SimulationUniforms {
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

vertex VertexOutput vertexMain(uint vertexID [[vertex_id]]) {
    const float2 positions[3] = { float2(-1.0, -1.0), float2(3.0, -1.0), float2(-1.0, 3.0) };
    const float2 coordinates[3] = { float2(0.0, 1.0), float2(2.0, 1.0), float2(0.0, -1.0) };
    VertexOutput output;
    output.position = float4(positions[vertexID], 0.0, 1.0);
    output.uv = coordinates[vertexID];
    return output;
}

float3 srgbToLinear(float3 value) {
    return select(value / 12.92, pow((value + 0.055) / 1.055, float3(2.4)), value > 0.04045);
}

float3 linearToSrgb(float3 value) {
    value = clamp(value, 0.0, 1.0);
    return select(value * 12.92, 1.055 * pow(value, float3(1.0 / 2.4)) - 0.055, value > 0.0031308);
}

float luminance(float3 value) {
    return dot(value, float3(0.2126, 0.7152, 0.0722));
}

float3 sampleLinear(texture2d<float> source, sampler sourceSampler, float2 uv) {
    return srgbToLinear(source.sample(sourceSampler, clamp(uv, 0.0, 1.0)).rgb);
}

float3 blurredSample(
    texture2d<float> source,
    sampler sourceSampler,
    float2 uv,
    constant SimulationUniforms& uniforms
) {
    if (uniforms.blurRadius < 0.01) {
        return sampleLinear(source, sourceSampler, uv);
    }
    float2 texel = float2(1.0 / max(uniforms.sourceWidth, 1.0), 1.0 / max(uniforms.sourceHeight, 1.0));
    float2 distance = texel * min(uniforms.blurRadius, 24.0);
    float3 result = sampleLinear(source, sourceSampler, uv) * 0.227027;
    result += sampleLinear(source, sourceSampler, uv + float2(distance.x, 0.0)) * 0.158108;
    result += sampleLinear(source, sourceSampler, uv - float2(distance.x, 0.0)) * 0.158108;
    result += sampleLinear(source, sourceSampler, uv + float2(0.0, distance.y)) * 0.158108;
    result += sampleLinear(source, sourceSampler, uv - float2(0.0, distance.y)) * 0.158108;
    result += sampleLinear(source, sourceSampler, uv + distance * 0.5) * 0.035635;
    result += sampleLinear(source, sourceSampler, uv - distance * 0.5) * 0.035635;
    result += sampleLinear(source, sourceSampler, uv + float2(distance.x, -distance.y) * 0.5) * 0.035635;
    result += sampleLinear(source, sourceSampler, uv + float2(-distance.x, distance.y) * 0.5) * 0.035635;
    return result;
}

float3 glareSample(
    texture2d<float> source,
    sampler sourceSampler,
    float2 uv,
    constant SimulationUniforms& uniforms
) {
    if (uniforms.glare < 0.01) return float3(0.0);
    float2 texel = float2(1.0 / max(uniforms.sourceWidth, 1.0), 1.0 / max(uniforms.sourceHeight, 1.0));
    float2 distance = texel * mix(6.0, 28.0, uniforms.glare);
    float3 neighborhood = float3(0.0);
    neighborhood += sampleLinear(source, sourceSampler, uv + float2(distance.x, 0.0));
    neighborhood += sampleLinear(source, sourceSampler, uv - float2(distance.x, 0.0));
    neighborhood += sampleLinear(source, sourceSampler, uv + float2(0.0, distance.y));
    neighborhood += sampleLinear(source, sourceSampler, uv - float2(0.0, distance.y));
    neighborhood += sampleLinear(source, sourceSampler, uv + distance);
    neighborhood += sampleLinear(source, sourceSampler, uv - distance);
    neighborhood += sampleLinear(source, sourceSampler, uv + float2(distance.x, -distance.y));
    neighborhood += sampleLinear(source, sourceSampler, uv + float2(-distance.x, distance.y));
    return max(neighborhood / 8.0 - 0.42, 0.0);
}

float3 applyColorModel(float3 color, constant SimulationUniforms& uniforms) {
    if (uniforms.colorMode == 1) {
        float gray = luminance(color);
        return mix(color, float3(gray), uniforms.strength);
    }
    if (uniforms.colorMode == 2) {
        float blueCone = dot(color, float3(0.02, 0.08, 0.90));
        return mix(color, float3(blueCone), uniforms.strength);
    }
    return float3(
        dot(uniforms.matrixRow0.xyz, color),
        dot(uniforms.matrixRow1.xyz, color),
        dot(uniforms.matrixRow2.xyz, color)
    );
}

float3 applyVisualField(float3 color, float2 uv, constant SimulationUniforms& uniforms) {
    if (uniforms.fieldMode == 0) return color;
    float2 globalUV = float2(uniforms.globalOffsetX, uniforms.globalOffsetY) +
        uv * float2(uniforms.globalScaleX, uniforms.globalScaleY);
    float2 delta = globalUV - float2(uniforms.fieldCenterX, uniforms.fieldCenterY);
    delta.x *= max(uniforms.globalAspect, 0.01);
    float distanceFromCenter = length(delta);
    float edge = smoothstep(uniforms.fieldSize, uniforms.fieldSize + uniforms.fieldFeather, distanceFromCenter);
    float center = 1.0 - edge;
    float gray = luminance(color);
    if (uniforms.fieldMode == 1) return color * (1.0 - edge * uniforms.fieldOpacity);
    if (uniforms.fieldMode == 2) return mix(color, float3(gray * 0.45), edge * uniforms.fieldOpacity);
    if (uniforms.fieldMode == 3) return mix(color, float3(gray * 0.35), center * uniforms.fieldOpacity);
    return color * (1.0 - center * uniforms.fieldOpacity);
}

fragment float4 fragmentMain(
    VertexOutput input [[stage_in]],
    texture2d<float> source [[texture(0)]],
    sampler sourceSampler [[sampler(0)]],
    constant SimulationUniforms& uniforms [[buffer(0)]]
) {
    float2 sourceUV = float2(uniforms.sourceOffsetX, uniforms.sourceOffsetY) +
        input.uv * float2(uniforms.sourceScaleX, uniforms.sourceScaleY);
    float3 color = blurredSample(source, sourceSampler, sourceUV, uniforms);
    color = applyColorModel(color, uniforms);
    float gray = luminance(color);
    color = mix(color, float3(gray), uniforms.saturationReduction);
    color = mix(color, float3(0.21404114), uniforms.contrastReduction);
    color *= 1.0 - uniforms.brightnessReduction;
    color *= float3(1.0, 1.0 - 0.18 * uniforms.cataract, 1.0 - 0.48 * uniforms.cataract);
    color = mix(color, float3(0.78), uniforms.cataract * 0.22);
    color += glareSample(source, sourceSampler, sourceUV, uniforms) * uniforms.glare * float3(1.0, 0.96, 0.86);
    color = applyVisualField(color, input.uv, uniforms);
    return float4(linearToSrgb(color), 1.0);
}
