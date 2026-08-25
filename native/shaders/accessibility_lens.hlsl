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
    // Tensor-product four-point Gauss-Hermite quadrature. The public blur value is
    // Gaussian sigma in physical pixels. Even-order quadrature avoids retaining an
    // excessively weighted sharp center sample at moderate and severe sigma values.
    const float nodes[4] = { -2.3344142, -0.7419638, 0.7419638, 2.3344142 };
    const float weights[4] = { 0.04587585, 0.45412415, 0.45412415, 0.04587585 };
    float sigma = min(blurRadius, 24.0);
    float3 result = float3(0.0, 0.0, 0.0);
    [unroll]
    for (int y = 0; y < 4; y++) {
        [unroll]
        for (int x = 0; x < 4; x++) {
            float2 offset = texel * sigma * float2(nodes[x], nodes[y]);
            result += sampleLinear(uv + offset) * weights[x] * weights[y];
        }
    }
    return result;
}

float glareVeil(float2 uv) {
    if (glare < 0.01) return 0.0;
    float2 texel = float2(1.0 / max(sourceWidth, 1.0), 1.0 / max(sourceHeight, 1.0));
    float shortestSide = max(min(sourceWidth, sourceHeight), 1.0);
    float outerRadius = clamp(shortestSide * lerp(0.025, 0.10, glare), 12.0, 160.0);
    float innerRadius = outerRadius * 0.18;
    const float2 directions[8] = {
        float2(1.0, 0.0),
        float2(-1.0, 0.0),
        float2(0.0, 1.0),
        float2(0.0, -1.0),
        float2(0.70710678, 0.70710678),
        float2(-0.70710678, 0.70710678),
        float2(0.70710678, -0.70710678),
        float2(-0.70710678, -0.70710678),
    };
    float inner = 0.0;
    float outer = 0.0;
    [unroll]
    for (int index = 0; index < 8; index++) {
        float2 direction = directions[index] * texel;
        inner += luminance(sampleLinear(uv + direction * innerRadius));
        outer += luminance(sampleLinear(uv + direction * outerRadius));
    }
    // Disability glare is a broad veiling luminance from intraocular straylight.
    // Near scatter dominates while the outer ring gives bright sources a visible halo.
    return inner * 0.09 + outer * 0.035;
}

float3 applyColorModel(float3 color) {
    if (colorMode == 1) {
        float gray = luminance(color);
        return lerp(color, float3(gray, gray, gray), strength);
    }
    if (colorMode == 2) {
        float blueCone = dot(color, float3(0.01775239, 0.10944209, 0.87256922));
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
    float3 neutral = float3(0.21404114, 0.21404114, 0.21404114);
    if (fieldMode == 1 || fieldMode == 2) return lerp(color, neutral, edge * fieldOpacity);
    return lerp(color, neutral, center * fieldOpacity);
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
    float veil = glareVeil(sourceUV);
    color = lerp(color, float3(veil, veil, veil), glare * 0.50);
    color = applyVisualField(color, input.uv);
    return float4(linearToSrgb(color), 1.0);
}
