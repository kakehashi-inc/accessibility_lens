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

Named color presets have deterministic strength. Anomalous trichromacy presets use 0.6, dichromacy and monochromacy presets use
1.0, and editing strength changes the UI preset to `custom`. Because the full dichromacy IDs intentionally resolve to fixed
Machado matrices, entering Custom from one changes the processing ID to the corresponding anomalous-trichromacy family while
retaining strength 1.0. Subsequent slider changes therefore use the published continuous severity model rather than a dead UI
control. The persisted preset ID and processing model are separate for this reason.

## Low-vision conditions

Pass order is deterministic: blur, color vision, saturation, contrast, brightness, cataract tint/haze, glare, then visual-field mask.

- Blur/acuity loss: one-pass nine-tap symmetric approximation with sampling distance 0-24 physical pixels.
- Contrast reduction: interpolation toward linear-light sRGB mid-gray, 0-100%.
- Brightness reduction: linear-light multiplier, 0-100%.
- Saturation reduction: interpolation toward Rec.709 luminance, 0-100%.
- Cataract review: configurable warm spectral attenuation plus veiling-luminance haze; never labeled a disease reproduction.
- Glare: thresholded eight-neighbor bright-region spread plus warm veiling contribution, 0-100%.

Named presets make team review reproducible. They are product review intensities, not clinical thresholds or mappings from a
visual-acuity measurement. Clinical visual impairment can be classified with measured acuity, but a shader blur radius cannot
be converted to that scale without calibrated physical display size, viewing distance, target size, and a validated acuity
test. The UI therefore reports actual blur pixels and normalized effect percentages only beside the detail controls, never as
occurrence statistics in the selector. Values are part of the persisted/shared contract:

| Preset ID | Blur px | Contrast | Brightness | Saturation | Glare | Cataract |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `reduced-acuity-mild` | 2 | 0 | 0 | 0 | 0 | 0 |
| `reduced-acuity-moderate` | 5 | 0.12 | 0 | 0 | 0 | 0 |
| `reduced-acuity-severe` | 9 | 0.25 | 0.08 | 0 | 0 | 0 |
| `reduced-contrast` | 0 | 0.42 | 0.10 | 0.12 | 0 | 0 |
| `glare-sensitivity` | 0 | 0.18 | 0 | 0 | 0.50 | 0 |
| `cataract-oriented` | 2.5 | 0.25 | 0 | 0.32 | 0.25 | 0.65 |

`none` uses zero for every low-vision parameter. `custom` retains current values. Editing any named preset changes its ID to
`custom`, so a named preset always resolves to the deterministic values above.

## Visual-field conditions

Visual field is a peer simulation category rather than a low-vision preset parameter.

- Tunnel/peripheral loss: feathered ellipse preserving the center and attenuating the periphery.
- Central loss: feathered central ellipse.
- Scotoma: adjustable normalized center, radius, opacity, and feather.

Named visual-field presets use deterministic normalized values. These percentages describe the overlay geometry, not angular
visual-field degrees: converting a screen-space ellipse to degrees requires viewing distance, physical display dimensions, and
gaze position that the application does not measure.

| Preset ID | Radius | Obscuration | Feather | Center X/Y |
| --- | ---: | ---: | ---: | ---: |
| `tunnel` | 42% | 90% | 10% | 50% / 50% |
| `peripheral-loss` | 48% | 80% | 12% | 50% / 50% |
| `central-loss` | 22% | 90% | 8% | 50% / 50% |
| `scotoma` | 12% | 95% | 5% | 50% / 50% |

Changing any field parameter retains the mask mode and current values and changes the UI preset to `custom`. Selecting
`custom` directly retains the source preset values.

Multiple conditions may be combined but the combination is never named as a diagnosis.

## References

- Machado et al., 2009, DOI 10.1109/TVCG.2009.113: https://pubmed.ncbi.nlm.nih.gov/19834201/
- Corrected paper and equations: https://profs.ic.uff.br/~laffernandes/content/publications/journal/2009_tvcg_15%286%29/machado_oliveira_fernandes-tvcg-15%286%29-2009-corrected.pdf
- Brettel, Viénot, and Mollon, 1997, DOI 10.1364/JOSAA.14.002647: https://opg.optica.org/josaa/abstract.cfm?URI=josaa-14-10-2647
- Matrix interpolation behavior: https://colorspacious.readthedocs.io/en/latest/reference.html#colorspacious.machado_et_al_2009_matrix
- Achromatopsia limitations: https://www.ncbi.nlm.nih.gov/books/NBK1418/
- WHO visual-acuity categories and measured visual-field criteria: https://iris.who.int/bitstream/10665/68601/1/WHO_PBL_03.91.pdf
