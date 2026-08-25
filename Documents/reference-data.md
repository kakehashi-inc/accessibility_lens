# Reference Data

## Purpose and structure

Occurrence references help a designer judge potential impact before choosing a simulation. They are not diagnostic claims and
must not imply that a product-defined shader preset reproduces every person in a reported population.

Language-neutral records live outside React components:

- `color-vision-prevalence.ts` stores color simulation ID, percentage or range, sex scope when supported, population scope,
  source metadata, evidence note, and review date.
- `visual-condition-occurrence.ts` stores low-vision or visual-field preset ID, a typed display context, population scope,
  source metadata, evidence note, and review date.
- Locale files turn typed contexts into concise Japanese and English wording. Medical source prose is never copied into UI.

## Display policy

Each selector item except None uses the condition name on the first line and an occurrence reference on the second. The lookup
order is:

1. a direct, scoped prevalence percentage or range;
2. a source-supported qualitative magnitude;
3. a clearly labeled prevalence of a representative related condition;
4. `-` only when research provides no responsible quantitative or qualitative magnitude.

Numeric values are percentages rather than a mixture of percentages and “one in N”. Age, geography, sex, year, or related-
condition scope is kept in the short UI text when needed to prevent false comparison. Low-vision and visual-field Custom choices
show that occurrence depends on the user-defined settings; color vision has no Custom choice. None has no second line. Shader
pixels, mask radius, opacity, and other implementation parameters are never occurrence data.

## Color-vision references

| ID | UI reference | Scope note |
| --- | --- | --- |
| `deuteranomaly` | male about 5%, female about 0.4% | commonly cited congenital estimates; population rates vary |
| `protanomaly` | male about 1%, female about 0.01% | same scope |
| `deuteranopia` | male about 1.5%, female about 0.01% | same scope |
| `protanopia` | male about 1%, female about 0.01% | same scope |
| `tritanomaly` | all tritan defects about 0.002–0.2% | family-level reported range, not a subtype-specific rate |
| `tritanopia` | all tritan defects about 0.002–0.2% | family-level reported range, not an additional population |
| `achromatopsia` | about 0.0033% | global rare-disease estimate |
| `rod-monochromacy` | about 0.0033% | clinical alias of complete achromatopsia; do not sum |
| `cone-monochromacy` | about 0.000001% | incidence estimate from a clinical review |
| `blue-cone-monochromacy` | about 0.001% | worldwide X-linked estimate |

Went and Pronk report about 0.2% for inherited tritan disturbances and argue that splitting tritanopia from tritanomaly is not
supported. An NCBI color-testing reference reports lower minimum estimates of roughly 0.002–0.008%. The UI therefore exposes
the reported family-level range on both choices rather than inventing separate precise values.

## Low-vision references

| Preset | UI reference | Interpretation |
| --- | --- | --- |
| mild reduced acuity | global about 3.27% (2020) | measured mild distance vision impairment |
| moderate reduced acuity | global about 3.34% (2020) | derived from 260 million cases / 7.79 billion people |
| severe reduced acuity | global about 0.45% (2020) | derived from 34.8 million cases / 7.79 billion people |
| reduced contrast | about 10% of US adults aged 71+ | study threshold; not a global all-age estimate |
| glare sensitivity | common in eye diseases affecting older adults | qualitative because comparable population prevalence is unavailable |
| cataract-oriented | vision-impairing cataract about 1.21% globally | 94 million / 7.79 billion; not prevalence of every cataract |
| glaucoma-oriented | glaucoma about 3.54% at ages 40–80 | direct disease prevalence; the low-vision parameters do not represent every presentation |
| age-related macular degeneration-oriented | late AMD about 0.37% at ages 45–85 | direct late-disease prevalence; the low-vision parameters do not imply a fixed field defect |
| retinitis pigmentosa-oriented | about 0.014–0.033% | direct disease range; phenotype and progression vary |
| custom | depends on settings | user-defined parameters are not an epidemiological category |

The acuity presets are repeatable product review intensities, not calibrated Snellen/decimal acuity reproductions. The measured
severity categories make the population magnitude useful, but they do not validate the shader as a medical simulator.

## Visual-field references

A field-loss shape is a functional review condition, not one disease. Direct general-population prevalence by screen-space mask
shape was not found, so each numeric second line is explicitly labeled as a related condition:

| Preset | UI reference | Why it is related rather than direct |
| --- | --- | --- |
| tunnel vision | retinitis pigmentosa about 0.014–0.033% | RP can progress to field constriction; timing and shape vary |
| peripheral loss | glaucoma about 3.54% at ages 40–80 | glaucoma has multiple field-loss patterns |
| central loss | late AMD about 0.37% at ages 45–85 | the preset does not reproduce every late-AMD field |
| scotoma | late AMD about 0.37% at ages 45–85 | scotomas have many causes; AMD is one scoped example |
| custom | depends on settings | user-defined mask |

## Maintenance and tests

Update the data module, source metadata, evidence note, review date, and both locale files together. Tests require complete
coverage for every non-None UI choice, bounded numeric values, HTTPS source links, valid review dates, locale-key parity, and
wording that does not present related-disease rates as direct field-loss prevalence.

## Sources

- NCBI Webvision congenital prevalence table: https://www.ncbi.nlm.nih.gov/books/NBK11538/table/ch28kallcolor.T1/
- Went and Pronk, tritan disturbances: https://pubmed.ncbi.nlm.nih.gov/3872255/
- NCBI color-testing classification: https://www.ncbi.nlm.nih.gov/books/NBK217820/?report=reader
- GeneReviews achromatopsia: https://www.ncbi.nlm.nih.gov/books/NBK1418/
- Cone dysfunction review: https://pmc.ncbi.nlm.nih.gov/articles/PMC1771989/
- Orphanet blue cone monochromatism: https://www.orpha.net/en/disease/detail/16
- Lancet Global Eye Health Commission: https://pmc.ncbi.nlm.nih.gov/articles/PMC7966694/
- GBD vision-impairment trends: https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/
- US older-adult contrast sensitivity: https://pmc.ncbi.nlm.nih.gov/articles/PMC9857701/
- WHO blindness and vision impairment: https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment
- GeneReviews retinitis pigmentosa: https://www.ncbi.nlm.nih.gov/books/NBK1417/
- Global glaucoma meta-analysis: https://doi.org/10.1016/j.ophtha.2014.05.013
- Global AMD meta-analysis: https://doi.org/10.1016/S2214-109X(13)70145-1
