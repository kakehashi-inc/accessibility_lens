import type { LowVisionPresetId, VisualFieldPresetId } from '../types';

export type OccurrenceDisplay =
    | {
          kind: 'percent';
          percent: number;
          context:
              | 'global-2020'
              | 'us-age-71-plus'
              | 'global-cataract-vision-impairment'
              | 'glaucoma-age-40-80'
              | 'late-amd-age-45-85'
              | 'related-glaucoma-age-40-80'
              | 'related-late-amd-age-45-85';
      }
    | {
          kind: 'percent-range';
          minimum: number;
          maximum: number;
          context: 'retinitis-pigmentosa' | 'related-retinitis-pigmentosa';
      }
    | {
          kind: 'qualitative';
          level: 'common-in-older-adult-eye-disease';
      }
    | {
          kind: 'settings-dependent';
      };

type ReferenceSource = {
    title: string;
    authorOrOrganization: string;
    publicationYear: number;
    doi: string | null;
    url: string;
};

export type VisualConditionOccurrenceRecord = {
    group: 'low-vision' | 'visual-field';
    presetId: LowVisionPresetId | VisualFieldPresetId;
    occurrence: OccurrenceDisplay;
    populationScope: string;
    evidenceNote: string;
    source: ReferenceSource | null;
    lastReviewed: string;
};

export const VISUAL_CONDITION_OCCURRENCE: readonly VisualConditionOccurrenceRecord[] = [
    {
        group: 'low-vision',
        presetId: 'reduced-acuity-mild',
        occurrence: { kind: 'percent', percent: 3.27, context: 'global-2020' },
        populationScope: 'All-age global crude prevalence of mild distance vision impairment in 2020',
        evidenceNote:
            'The UI preset is an accessibility approximation and is not calibrated to reproduce a measured visual acuity.',
        source: {
            title: 'The Lancet Global Health Commission on Global Eye Health: vision beyond 2020',
            authorOrOrganization: 'Burton et al.',
            publicationYear: 2021,
            doi: '10.1016/S2214-109X(20)30488-5',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7966694/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'low-vision',
        presetId: 'reduced-acuity-moderate',
        occurrence: { kind: 'percent', percent: 3.34, context: 'global-2020' },
        populationScope: 'Derived all-age global crude prevalence of moderate distance vision impairment in 2020',
        evidenceNote:
            'Derived from 260 million cases and a 7.79 billion global population reported by the source. The UI preset is not a diagnostic acuity reproduction.',
        source: {
            title: 'Trends in prevalence of blindness and distance and near vision impairment over 30 years',
            authorOrOrganization: 'GBD 2019 Blindness and Vision Impairment Collaborators',
            publicationYear: 2021,
            doi: '10.1016/S2214-109X(20)30425-3',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'low-vision',
        presetId: 'reduced-acuity-severe',
        occurrence: { kind: 'percent', percent: 0.45, context: 'global-2020' },
        populationScope: 'Derived all-age global crude prevalence of severe distance vision impairment in 2020',
        evidenceNote:
            'Derived from 34.8 million cases and a 7.79 billion global population reported by the source. The UI preset is not a diagnostic acuity reproduction.',
        source: {
            title: 'Trends in prevalence of blindness and distance and near vision impairment over 30 years',
            authorOrOrganization: 'GBD 2019 Blindness and Vision Impairment Collaborators',
            publicationYear: 2021,
            doi: '10.1016/S2214-109X(20)30425-3',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'low-vision',
        presetId: 'reduced-contrast',
        occurrence: { kind: 'percent', percent: 10, context: 'us-age-71-plus' },
        populationScope: 'United States adults aged 71 years and older using the study threshold',
        evidenceNote:
            'The study reports materially different rates under another threshold, so the UI states the population scope and does not generalize this figure globally.',
        source: {
            title: 'Population Prevalence of Vision Impairment in US Adults 71 Years and Older',
            authorOrOrganization: 'Ehrlich et al.',
            publicationYear: 2023,
            doi: '10.1001/jamaophthalmol.2022.5840',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9857701/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'low-vision',
        presetId: 'glare-sensitivity',
        occurrence: { kind: 'qualitative', level: 'common-in-older-adult-eye-disease' },
        populationScope: 'Older adults with common ocular diseases',
        evidenceNote:
            'A comparable general-population prevalence was not identified. The source describes impaired glare tolerance as common in several ocular diseases affecting older adults.',
        source: {
            title: 'Visual Impairment and Driving in Older Adults: A Narrative Review',
            authorOrOrganization: 'Narrative review authors',
            publicationYear: 2026,
            doi: null,
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13194245/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'low-vision',
        presetId: 'cataract-oriented',
        occurrence: { kind: 'percent', percent: 1.21, context: 'global-cataract-vision-impairment' },
        populationScope:
            'Approximate share of the 2020 global population with distance vision impairment or blindness caused by cataract',
        evidenceNote:
            'Derived from the WHO estimate of 94 million affected people and the reported 2020 global population of 7.79 billion. This is not the prevalence of every cataract.',
        source: {
            title: 'Blindness and vision impairment',
            authorOrOrganization: 'World Health Organization',
            publicationYear: 2026,
            doi: null,
            url: 'https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment',
        },
        lastReviewed: '2026-08-25',
    },
    {
        group: 'low-vision',
        presetId: 'glaucoma-oriented',
        occurrence: { kind: 'percent', percent: 3.54, context: 'glaucoma-age-40-80' },
        populationScope: 'Global glaucoma prevalence among people aged 40 to 80',
        evidenceNote:
            'The occurrence value is for glaucoma. This low-vision preset does not change the independently selected visual-field condition.',
        source: {
            title: 'Global Prevalence of Glaucoma and Projections of Glaucoma Burden through 2040',
            authorOrOrganization: 'Tham et al.',
            publicationYear: 2014,
            doi: '10.1016/j.ophtha.2014.05.013',
            url: 'https://www.aaojournal.org/article/S0161-6420(14)00433-3/fulltext',
        },
        lastReviewed: '2026-08-25',
    },
    {
        group: 'low-vision',
        presetId: 'age-related-macular-degeneration-oriented',
        occurrence: { kind: 'percent', percent: 0.37, context: 'late-amd-age-45-85' },
        populationScope: 'Pooled prevalence of late age-related macular degeneration among people aged 45 to 85',
        evidenceNote:
            'The occurrence value is for late AMD. This low-vision preset does not change the independently selected central-loss or scotoma condition.',
        source: {
            title: 'Global prevalence of age-related macular degeneration and disease burden projection for 2020 and 2040',
            authorOrOrganization: 'Wong et al.',
            publicationYear: 2014,
            doi: '10.1016/S2214-109X(13)70145-1',
            url: 'https://www.iapb.org/wp-content/uploads/2020/09/Global_prevalence_of_age-related_macular_degenerat.pdf',
        },
        lastReviewed: '2026-08-25',
    },
    {
        group: 'low-vision',
        presetId: 'retinitis-pigmentosa-oriented',
        occurrence: {
            kind: 'percent-range',
            minimum: 0.014,
            maximum: 0.033,
            context: 'retinitis-pigmentosa',
        },
        populationScope: 'Retinitis pigmentosa prevalence reported by GeneReviews',
        evidenceNote:
            'The occurrence value is for retinitis pigmentosa. This low-vision preset does not change the independently selected tunnel-vision condition.',
        source: {
            title: 'Nonsyndromic Retinitis Pigmentosa Overview',
            authorOrOrganization: 'GeneReviews, NCBI Bookshelf',
            publicationYear: 2026,
            doi: null,
            url: 'https://www.ncbi.nlm.nih.gov/books/NBK1417/',
        },
        lastReviewed: '2026-08-25',
    },
    {
        group: 'low-vision',
        presetId: 'custom',
        occurrence: { kind: 'settings-dependent' },
        populationScope: 'User-defined combination',
        evidenceNote: 'A custom parameter combination does not identify an epidemiological population.',
        source: null,
        lastReviewed: '2026-08-24',
    },
    {
        group: 'visual-field',
        presetId: 'tunnel',
        occurrence: {
            kind: 'percent-range',
            minimum: 0.014,
            maximum: 0.033,
            context: 'related-retinitis-pigmentosa',
        },
        populationScope:
            'Retinitis pigmentosa prevalence; a related cause rather than the prevalence of tunnel vision itself',
        evidenceNote:
            'GeneReviews reports 14 to 33 cases per 100,000 and describes progressive visual-field constriction. Not every affected person has the same field at the same time.',
        source: {
            title: 'Nonsyndromic Retinitis Pigmentosa Overview',
            authorOrOrganization: 'GeneReviews, NCBI Bookshelf',
            publicationYear: 2026,
            doi: null,
            url: 'https://www.ncbi.nlm.nih.gov/books/NBK1417/',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'visual-field',
        presetId: 'peripheral-loss',
        occurrence: { kind: 'percent', percent: 3.54, context: 'related-glaucoma-age-40-80' },
        populationScope:
            'Global glaucoma prevalence among people aged 40 to 80; a related cause rather than the prevalence of peripheral field loss itself',
        evidenceNote:
            'Glaucoma produces multiple field-loss patterns and the preset is not a glaucoma diagnosis simulation.',
        source: {
            title: 'Global Prevalence of Glaucoma and Projections of Glaucoma Burden through 2040',
            authorOrOrganization: 'Tham et al.',
            publicationYear: 2014,
            doi: '10.1016/j.ophtha.2014.05.013',
            url: 'https://www.aaojournal.org/article/S0161-6420(14)00433-3/fulltext',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'visual-field',
        presetId: 'central-loss',
        occurrence: { kind: 'percent', percent: 0.37, context: 'related-late-amd-age-45-85' },
        populationScope:
            'Pooled prevalence of late age-related macular degeneration among people aged 45 to 85; a related cause rather than the prevalence of central field loss itself',
        evidenceNote:
            'The preset is a functional mask and does not reproduce every pattern of late age-related macular degeneration.',
        source: {
            title: 'Global prevalence of age-related macular degeneration and disease burden projection for 2020 and 2040',
            authorOrOrganization: 'Wong et al.',
            publicationYear: 2014,
            doi: '10.1016/S2214-109X(13)70145-1',
            url: 'https://www.iapb.org/wp-content/uploads/2020/09/Global_prevalence_of_age-related_macular_degenerat.pdf',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'visual-field',
        presetId: 'scotoma',
        occurrence: { kind: 'percent', percent: 0.37, context: 'related-late-amd-age-45-85' },
        populationScope:
            'Pooled prevalence of late age-related macular degeneration among people aged 45 to 85; one related cause rather than the prevalence of scotoma itself',
        evidenceNote:
            'Scotomas have many causes. The UI uses a scoped related-condition value instead of implying a single prevalence for all scotomas.',
        source: {
            title: 'Global prevalence of age-related macular degeneration and disease burden projection for 2020 and 2040',
            authorOrOrganization: 'Wong et al.',
            publicationYear: 2014,
            doi: '10.1016/S2214-109X(13)70145-1',
            url: 'https://www.iapb.org/wp-content/uploads/2020/09/Global_prevalence_of_age-related_macular_degenerat.pdf',
        },
        lastReviewed: '2026-08-24',
    },
    {
        group: 'visual-field',
        presetId: 'custom',
        occurrence: { kind: 'settings-dependent' },
        populationScope: 'User-defined combination',
        evidenceNote: 'A custom parameter combination does not identify an epidemiological population.',
        source: null,
        lastReviewed: '2026-08-24',
    },
];

export function findVisualConditionOccurrence(
    group: VisualConditionOccurrenceRecord['group'],
    presetId: LowVisionPresetId | VisualFieldPresetId
): VisualConditionOccurrenceRecord | null {
    return VISUAL_CONDITION_OCCURRENCE.find(record => record.group === group && record.presetId === presetId) ?? null;
}
