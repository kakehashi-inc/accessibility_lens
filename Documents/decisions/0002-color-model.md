# Decision 0002: Machado severity model

- Status: Accepted
- Date: 2026-08-24

## Decision

Use the published Machado, Oliveira, and Fernandes model for protan, deutan, and tritan severity. Interpolate between adjacent
published severity matrices and apply the result to linear-light sRGB. Keep constants identical in HLSL, Metal, and CPU tests.

## Rationale

The model handles normal vision, anomalous trichromacy, and dichromacy in one physiologically based framework and was validated
with color-vision-deficient and normal-observer groups. It avoids scientifically unsupported direct interpolation from the
original image to an arbitrary full-deficiency transform.

## Consequences

Monochromacy and low-vision effects need separately documented approximations. The product must retain a non-diagnostic disclaimer,
and simulation parity requires reference-pixel/image tests across both shader languages.
