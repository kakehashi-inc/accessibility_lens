# Accessibility Simulation

## Product language

These transformations are review conditions, not diagnoses and not exact reconstructions of any person's vision. Individual
perception, display calibration, ambient light, adaptation, acuity, and disease progression vary. UI text must say “simulation”
or “review condition” and must not promise medical fidelity.

## Shared color pipeline

```text
sRGB input -> IEC sRGB gamma decode -> linear RGB -> simulation matrix/model
-> finite-value guard and [0,1] gamut clamp -> IEC sRGB gamma encode -> later visual passes
```

HLSL and Metal use matching float constants, row/column convention, operation order, and clamping. Automated source-parity tests
guard the shared constants and pass order; reference-image comparison on both GPU APIs remains a target-hardware test.

The audit uses three evidence levels:

- **A — validated model:** the image transform and its control variable are supported by a directly applicable study.
- **B — measured proxy:** the selected value comes from a clinical or experimental measure, but the real-time transform is a
  documented approximation of that measure.
- **C — functional review condition:** the effect is useful for hiding or degrading information during accessibility review,
  but there is no defensible mapping from its slider to a population-wide clinical severity.

## Color-vision models

Machado, Oliveira, and Fernandes (2009) is the primary model for protan, deutan, and tritan families. It unifies anomalous
trichromacy and dichromacy and supplies matrices at severity steps from 0 to 1. Intermediate values interpolate only between
adjacent published matrices, not directly between the original and the full dichromat image.

- `protanomaly`: Machado protan matrix at severity 0 < s < 1.
- `protanopia`: Machado protan matrix at s = 1.
- `deuteranomaly`: Machado deutan matrix at severity 0 < s < 1.
- `deuteranopia`: Machado deutan matrix at s = 1.
- `tritanomaly`: Machado tritan matrix at severity 0 < s < 1.
- `tritanopia`: Machado tritan matrix at s = 1.
- `achromatopsia` / `rod-monochromacy`: Rec.709 linear luminance replicated to RGB, plus separately configurable acuity and glare.
- `blue-cone-monochromacy`: an accessibility model retaining S-cone-weighted luminance. A normal display cannot reproduce
  photophobia, adaptation, nystagmus, or individual residual vision; that limitation belongs in documentation, not an isolated
  parenthetical UI qualifier.
- `cone-monochromacy`: grayscale approximation only. It is not split into unsupported L/M-only appearance categories because
  no sufficiently validated display model was selected.

Achromatopsia and rod monochromacy are aliases clinically and must not be presented as statistically independent populations.

Color vision has no `custom` category. The following table is the complete option audit:

| Choice | Transform | Adjustable | Default | Evidence and constraint |
| --- | --- | --- | ---: | --- |
| `none` | identity | no | 0% | exact no-op |
| `protanomaly` | adjacent Machado protan matrices | 1–99% | 50% | A; 50% is the model-axis midpoint, not population median severity |
| `protanopia` | Machado protan matrix at 1.0 | no | 100% | A; complete dichromacy is not a partially adjustable condition |
| `deuteranomaly` | adjacent Machado deutan matrices | 1–99% | 50% | A; same midpoint constraint |
| `deuteranopia` | Machado deutan matrix at 1.0 | no | 100% | A |
| `tritanomaly` | adjacent Machado tritan matrices | 1–99% | 50% | A; same midpoint constraint |
| `tritanopia` | Machado tritan matrix at 1.0 | no | 100% | A |
| `achromatopsia` | Rec.709 luminance replicated to RGB | no | 100% | C; an achromatic color-information review, not photophobia/acuity simulation |
| `rod-monochromacy` | same achromatic transform | no | 100% | C; complete achromatopsia/rod monochromacy are clinical aliases |
| `cone-monochromacy` | same achromatic transform | no | 100% | C; the umbrella term does not identify the surviving cone class |
| `blue-cone-monochromacy` | normalized S-cone proxy replicated to RGB | no | 100% | C; retains the standard linear-sRGB-to-S response but cannot reproduce rod/S conditional dichromacy |

The S-cone proxy uses `(0.01775239, 0.10944209, 0.87256922)`, the S row of the normalized Hunt-Pointer-Estevez-style
linear-sRGB-to-LMS transform, rather than the former rounded custom weights. Blue-cone monochromacy retains rods and S cones,
can have residual tritan discrimination, and varies with illuminance and age; no validated general RGB-display appearance model
was found. It therefore has no severity slider and must not be presented as an exact color appearance.

Native code forces fixed conditions to their fixed strength even if a malformed or older client sends another strength. Legacy
custom settings migrate by meaning: zero to None, full protan/deutan/tritan severity to the corresponding dichromacy,
intermediate severity to the corresponding anomalous trichromacy, and monochromacy to its fixed complete form.

## Low-vision conditions

Pass order is deterministic: blur, color vision, saturation, contrast, brightness, cataract tint/haze, glare, then visual-field mask.

- Blur/acuity loss: sixteen-sample tensor-product four-point Gauss-Hermite approximation of an isotropic Gaussian. The stored
  value is Gaussian sigma in physical pixels, clamped to 0–24. The approximation preserves unit weight and sigma-scale second
  moment. Even-order quadrature avoids leaving a heavily weighted unblurred center sample. It increases sampling cost from the
  former ad-hoc nine taps to sixteen, so Full HD/4K target-GPU performance must be remeasured.
- Contrast reduction: interpolation toward linear-light sRGB mid-gray, 0-100%.
- Brightness reduction: linear-light multiplier, 0-100%.
- Saturation reduction: interpolation toward Rec.709 luminance, 0-100%.
- Cataract review: configurable warm spectral attenuation plus veiling-luminance haze; never labeled a disease reproduction.
- Glare: neutral veiling luminance from sixteen linear-light luminance samples, 0-100%. Eight directions are sampled at an
  inner and outer radius. The inner ring carries 72% and the outer ring 28% of the normalized veil. The outer radius spans
  2.5-10% of the shorter source dimension, clamped to 12-160 physical pixels; the inner radius is 18% of the outer radius.
  The result blends with the processed image by up to 50% rather than being added and clipped.

The acuity anchors use Leung et al.'s screen-based Gaussian-blur regression. Their pooled model reports sigma 2.4, 7.3, and
19.8 for the midpoints of mild, moderate, and severe logMAR categories, respectively, across tested 94, 170, and 218 PPI
displays at a controlled one-metre distance. This is evidence level B because Accessibility Lens does not control viewing
distance, display luminance, the viewer's baseline acuity, or an acuity-test target.

The reduced-contrast preset uses the published generic moderate Pelli-Robson score 1.20 with normal reference 2.0. A global
linear-light contrast scale of `10^(1.20 - 2.0) = 0.1585` gives a reduction of 0.8415, stored as 0.84. This is evidence level B:
global compression is not the local spatial-frequency thresholding used by a full contrast-sensitivity-function model.

Glare and cataract do not have a single population-wide moderate image parameter. Their presets are evidence level C
middle-intensity review conditions. Disability glare is defined by broad intraocular straylight that produces veiling
luminance and reduces retinal contrast. The former implementation sampled only one ring, subtracted a hard linear-light
threshold of 0.42, and additively clipped the result. It was effectively zero for most ordinary UI content and invisible in
already bright areas. The current two-ring normalized veil remains a screen-space SDR approximation: the application does not
know absolute luminance, viewing angle, observer age, pigmentation, adaptation, or the HDR energy required by a calibrated CIE
glare-spread calculation.

The glare preset uses a 50% control. The cataract-oriented low-vision preset combines a mild acuity anchor with 50% global contrast
compression, moderate desaturation, a 30% glare control, and a midpoint lens tint/haze control. The combination follows
supported symptom types—scatter/glare, contrast loss, blur, and color shift—but is not a claim that an average cataract looks
this way. Low-vision values are part of the persisted/shared contract:

| Preset ID | Blur px | Contrast | Brightness | Saturation | Glare | Cataract |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `reduced-acuity-mild` | 2.4 | 0 | 0 | 0 | 0 | 0 |
| `reduced-acuity-moderate` | 7.3 | 0 | 0 | 0 | 0 | 0 |
| `reduced-acuity-severe` | 19.8 | 0 | 0 | 0 | 0 | 0 |
| `reduced-contrast` | 0 | 0.84 | 0 | 0 | 0 | 0 |
| `glare-sensitivity` | 0 | 0 | 0 | 0 | 0.50 | 0 |
| `cataract-oriented` | 2.4 | 0.50 | 0 | 0.20 | 0.30 | 0.50 |
| `glaucoma-oriented` | 0 | 0.38 | 0 | 0 | 0 | 0 |
| `age-related-macular-degeneration-oriented` | 2.4 | 0.31 | 0 | 0 | 0 | 0 |
| `retinitis-pigmentosa-oriented` | 2.4 | 0.50 | 0.45 | 0 | 0.30 | 0 |

`none` uses zero for every low-vision parameter. `custom` retains current values. Editing any named preset changes its ID to
`custom`, so a named preset always resolves to the deterministic values above.

The four disease-oriented entries above are ordinary choices in the existing low-vision selector. They set only low-vision
parameters and never change color vision or the independently selected visual-field condition. Editing any of their parameters
changes the low-vision choice to `custom`, exactly like every other named low-vision preset.

The contrast conversions use `reduction = 1 - 10^(measured logCS - reference logCS)`. The glaucoma and AMD studies establish
group-level functional differences, not a universal per-person shader value. Retinitis pigmentosa is especially heterogeneous;
published cohorts show night blindness, ring/island scotomas, wide visual-field MD ranges, and materially worse mesopic
contrast. Its low-vision preset intentionally stays less severe than the cited cohort averages and must not be labeled a
disease-stage reproduction. Where a reviewer also wants to examine a field effect, that separate visual-field choice must be
made explicitly. Diabetic retinopathy is not included: one fixed low-vision parameter set cannot responsibly represent its
variable, multifocal retinal effects.

## Visual-field conditions

Visual field is a peer simulation category rather than a low-vision preset parameter.

- Tunnel/peripheral loss: feathered ellipse preserving the center and attenuating the periphery.
- Central loss: feathered central ellipse.
- Scotoma: adjustable normalized center, radius, opacity, and feather.

Every loss region now blends toward neutral linear-light sRGB mid-gray instead of showing some defects as black and others as
dimmed grayscale. This consistently removes local content and avoids implying that a person necessarily perceives a black
patch. It still cannot reproduce cortical filling-in.

Named visual-field presets use deterministic normalized values. These percentages describe the overlay geometry, not angular
visual-field degrees: converting a screen-space ellipse to degrees requires viewing distance, physical display dimensions, and
gaze position that the application does not measure.

| Preset ID | Radius | Obscuration | Feather | Center X/Y |
| --- | ---: | ---: | ---: | ---: |
| `tunnel` | 36% | 85% | 8% | 50% / 50% |
| `peripheral-loss` | 48% | 65% | 10% | 50% / 50% |
| `central-loss` | 18% | 75% | 6% | 50% / 50% |
| `scotoma` | 12% | 75% | 4% | 62% / 45% |

These are evidence level C, middle-intensity **screen-review** defaults. Published simulated-field studies use gaze-contingent
masks expressed in visual angle (commonly 2–10 degrees, with central scotoma progression studies using 6–11 degrees), and
moderate-to-advanced AMD scotomas can be much larger. Accessibility Lens currently has no eye tracker and does not know viewing
distance or physical display dimensions. Consequently, converting a screen-space radius into clinical degrees, calling one
mask a medically moderate field loss, or keeping a defect fixed on the retina is not defensible. The controls remain adjustable
for size, opacity, feather, and center; changing one produces `custom`.

Changing any field parameter retains the mask mode and current values and changes the UI preset to `custom`. Selecting
`custom` directly retains the source preset values.

Multiple conditions may be combined but the combination is never named as a diagnosis.

## References

- Machado et al., 2009, DOI 10.1109/TVCG.2009.113: https://pubmed.ncbi.nlm.nih.gov/19834201/
- Corrected paper and equations: https://profs.ic.uff.br/~laffernandes/content/publications/journal/2009_tvcg_15%286%29/machado_oliveira_fernandes-tvcg-15%286%29-2009-corrected.pdf
- Brettel, Viénot, and Mollon, 1997, DOI 10.1364/JOSAA.14.002647: https://opg.optica.org/josaa/abstract.cfm?URI=josaa-14-10-2647
- Matrix interpolation behavior: https://colorspacious.readthedocs.io/en/latest/reference.html#colorspacious.machado_et_al_2009_matrix
- Colorspacious linear-sRGB CVD conversion path: https://github.com/njsmith/colorspacious/blob/master/colorspacious/conversion.py
- Achromatopsia limitations: https://www.ncbi.nlm.nih.gov/books/NBK1418/
- Blue-cone monochromacy phenotype and residual discrimination: https://pmc.ncbi.nlm.nih.gov/articles/PMC2676201/
- Cone dysfunction syndromes review: https://pmc.ncbi.nlm.nih.gov/articles/PMC4717370/
- Screen Gaussian blur to logMAR regression: https://doi.org/10.1080/10447318.2026.2664698
- Reduced-acuity/contrast CSF simulation: https://pmc.ncbi.nlm.nih.gov/articles/PMC5558613/
- Generic low-vision severity anchors: https://pmc.ncbi.nlm.nih.gov/articles/PMC8993136/
- Cataract symptom pipeline and patient pilot: https://www.cg.tuwien.ac.at/research/publications/2020/KROESL-2020-SVI/KROESL-2020-SVI-thesis.pdf
- CIE disability-glare equations and validity domains: https://www.cie.co.at/publications/cie-collection-glare-2002
- Disability glare as veiling luminance from ocular straylight: https://pmc.ncbi.nlm.nih.gov/articles/PMC11051364/
- Moderate glaucoma visual function and contrast sensitivity: https://pmc.ncbi.nlm.nih.gov/articles/PMC5107829/
- Glaucoma severity, mean deviation, and contrast sensitivity: https://pmc.ncbi.nlm.nih.gov/articles/PMC11180245/
- Intermediate AMD visual function and Pelli-Robson values: https://pmc.ncbi.nlm.nih.gov/articles/PMC11985047/
- Retinitis pigmentosa contrast acuity under mesopic and glare conditions: https://pmc.ncbi.nlm.nih.gov/articles/PMC3545133/
- Gaze-contingent central/peripheral masks at 2–10 degrees: https://pmc.ncbi.nlm.nih.gov/articles/PMC10584020/
- Progressive simulated central scotomas at 6–11 degrees: https://pubmed.ncbi.nlm.nih.gov/29351352/
- Moderate-to-advanced AMD scotoma ranges: https://pmc.ncbi.nlm.nih.gov/articles/PMC5744893/
- WHO visual-acuity categories and measured visual-field criteria: https://iris.who.int/bitstream/10665/68601/1/WHO_PBL_03.91.pdf
