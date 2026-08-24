import type { ColorVisionSimulationId } from '../types';

export type PrevalenceRecord = {
    simulationId: ColorVisionSimulationId;
    representativePercent: number | null;
    rangePercent?: {
        minimum: number;
        maximum: number;
    };
    malePercent: number | null;
    femalePercent: number | null;
    displayScope?: 'tritan-family';
    priority: 'high' | 'medium' | 'rare';
    populationScope: string;
    sourceTitle: string;
    authorOrOrganization: string;
    publicationYear: number;
    doi: string | null;
    url: string;
    lastReviewed: string;
    evidenceNote: string;
    additionalSourceUrls?: readonly string[];
};

export const COLOR_VISION_PREVALENCE: readonly PrevalenceRecord[] = [
    {
        simulationId: 'deuteranomaly',
        representativePercent: null,
        malePercent: 5,
        femalePercent: 0.4,
        priority: 'high',
        populationScope: 'Commonly cited congenital estimates; population rates vary',
        sourceTitle: 'Prevalence of congenital color deficiencies',
        authorOrOrganization: 'Kalloniatis and Luu, Webvision',
        publicationYear: 2005,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK11538/table/ch28kallcolor.T1/?report=objectonly',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Do not treat as a global universal rate.',
    },
    {
        simulationId: 'protanomaly',
        representativePercent: null,
        malePercent: 1,
        femalePercent: 0.01,
        priority: 'medium',
        populationScope: 'Commonly cited congenital estimates; population rates vary',
        sourceTitle: 'Prevalence of congenital color deficiencies',
        authorOrOrganization: 'Kalloniatis and Luu, Webvision',
        publicationYear: 2005,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK11538/table/ch28kallcolor.T1/?report=objectonly',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Do not treat as a global universal rate.',
    },
    {
        simulationId: 'deuteranopia',
        representativePercent: null,
        malePercent: 1.5,
        femalePercent: 0.01,
        priority: 'medium',
        populationScope: 'Commonly cited congenital estimates; population rates vary',
        sourceTitle: 'Prevalence of congenital color deficiencies',
        authorOrOrganization: 'Kalloniatis and Luu, Webvision',
        publicationYear: 2005,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK11538/table/ch28kallcolor.T1/?report=objectonly',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Do not treat as a global universal rate.',
    },
    {
        simulationId: 'protanopia',
        representativePercent: null,
        malePercent: 1,
        femalePercent: 0.01,
        priority: 'medium',
        populationScope: 'Commonly cited congenital estimates; population rates vary',
        sourceTitle: 'Prevalence of congenital color deficiencies',
        authorOrOrganization: 'Kalloniatis and Luu, Webvision',
        publicationYear: 2005,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK11538/table/ch28kallcolor.T1/?report=objectonly',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Do not treat as a global universal rate.',
    },
    {
        simulationId: 'tritanomaly',
        representativePercent: null,
        rangePercent: { minimum: 0.002, maximum: 0.2 },
        malePercent: null,
        femalePercent: null,
        displayScope: 'tritan-family',
        priority: 'rare',
        populationScope: 'Reported estimates for inherited tritan disturbances as a group',
        sourceTitle: 'The genetics of tritan disturbances',
        authorOrOrganization: 'Went and Pronk',
        publicationYear: 1985,
        doi: '10.1007/BF00293036',
        url: 'https://pubmed.ncbi.nlm.nih.gov/3872255/',
        lastReviewed: '2026-08-24',
        evidenceNote:
            'The evidence does not support splitting the frequency between tritanopia and tritanomaly. Published estimates vary substantially, so the UI reports a family-level range.',
        additionalSourceUrls: ['https://www.ncbi.nlm.nih.gov/books/NBK217820/?report=reader'],
    },
    {
        simulationId: 'tritanopia',
        representativePercent: null,
        rangePercent: { minimum: 0.002, maximum: 0.2 },
        malePercent: null,
        femalePercent: null,
        displayScope: 'tritan-family',
        priority: 'rare',
        populationScope: 'Reported estimates for inherited tritan disturbances as a group',
        sourceTitle: 'The genetics of tritan disturbances',
        authorOrOrganization: 'Went and Pronk',
        publicationYear: 1985,
        doi: '10.1007/BF00293036',
        url: 'https://pubmed.ncbi.nlm.nih.gov/3872255/',
        lastReviewed: '2026-08-24',
        evidenceNote:
            'The evidence does not support splitting the frequency between tritanopia and tritanomaly. Published estimates vary substantially, so the UI reports a family-level range.',
        additionalSourceUrls: ['https://www.ncbi.nlm.nih.gov/books/NBK217820/?report=reader'],
    },
    {
        simulationId: 'achromatopsia',
        representativePercent: 0.0033,
        malePercent: null,
        femalePercent: null,
        priority: 'rare',
        populationScope: 'Estimated global prevalence; founder populations differ',
        sourceTitle: 'Achromatopsia',
        authorOrOrganization: 'GeneReviews, NCBI Bookshelf',
        publicationYear: 2018,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK1418/',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Complete achromatopsia is also called rod monochromacy.',
    },
    {
        simulationId: 'rod-monochromacy',
        representativePercent: 0.0033,
        malePercent: null,
        femalePercent: null,
        priority: 'rare',
        populationScope: 'Alias of complete achromatopsia; not an additional population',
        sourceTitle: 'Achromatopsia',
        authorOrOrganization: 'GeneReviews, NCBI Bookshelf',
        publicationYear: 2018,
        doi: null,
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK1418/',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Do not sum with achromatopsia.',
    },
    {
        simulationId: 'cone-monochromacy',
        representativePercent: 0.000_001,
        malePercent: null,
        femalePercent: null,
        priority: 'rare',
        populationScope: 'Incidence estimate reported in a clinical review',
        sourceTitle: 'The cone dysfunction syndromes',
        authorOrOrganization: 'Michaelides, Hunt, and Moore',
        publicationYear: 2004,
        doi: '10.1136/bjo.2003.027102',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1771989/',
        lastReviewed: '2026-08-24',
        evidenceNote: 'The review reports an estimated incidence of one in 100 million.',
    },
    {
        simulationId: 'blue-cone-monochromacy',
        representativePercent: 0.001,
        malePercent: null,
        femalePercent: null,
        priority: 'rare',
        populationScope: 'Worldwide estimate; X-linked recessive',
        sourceTitle: 'Blue cone monochromatism',
        authorOrOrganization: 'Orphanet',
        publicationYear: 2013,
        doi: null,
        url: 'https://www.orpha.net/en/disease/detail/16',
        lastReviewed: '2026-08-24',
        evidenceNote: 'Female prevalence is not presented as a precise percentage.',
    },
];

export function findPrevalence(simulationId: ColorVisionSimulationId): PrevalenceRecord | null {
    return COLOR_VISION_PREVALENCE.find(record => record.simulationId === simulationId) ?? null;
}
