import React from 'react';
import {
    Alert,
    Box,
    Button,
    FormControl,
    IconButton,
    InputLabel,
    Menu,
    MenuItem,
    Paper,
    Select,
    Slider,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MinimizeRoundedIcon from '@mui/icons-material/MinimizeRounded';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import PowerSettingsNewRoundedIcon from '@mui/icons-material/PowerSettingsNewRounded';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type {
    AppLanguagePreference,
    AppSettings,
    ColorVisionPresetId,
    ColorVisionSimulationId,
    LowVisionPresetId,
    VisualFieldPresetId,
    VisualParameters,
} from '@shared/types';
import { colorVisionParametersForPreset, editableColorVisionModel } from '@shared/color-vision-presets';
import { lowVisionParametersForPreset, type LowVisionParameters } from '@shared/low-vision-presets';
import { findPrevalence } from '@shared/reference-data/color-vision-prevalence';
import {
    findVisualConditionOccurrence,
    type OccurrenceDisplay,
} from '@shared/reference-data/visual-condition-occurrence';
import { visualFieldParametersForPreset } from '@shared/visual-field-presets';
import { useAppStore } from '../store/app-store';

const COLOR_OPTIONS: ColorVisionPresetId[] = [
    'none',
    'protanomaly',
    'protanopia',
    'deuteranomaly',
    'deuteranopia',
    'tritanomaly',
    'tritanopia',
    'achromatopsia',
    'rod-monochromacy',
    'cone-monochromacy',
    'blue-cone-monochromacy',
    'custom',
];

const LOW_VISION_OPTIONS: LowVisionPresetId[] = [
    'none',
    'reduced-acuity-mild',
    'reduced-acuity-moderate',
    'reduced-acuity-severe',
    'reduced-contrast',
    'glare-sensitivity',
    'cataract-oriented',
    'custom',
];

const VISUAL_FIELD_OPTIONS: VisualFieldPresetId[] = [
    'none',
    'tunnel',
    'peripheral-loss',
    'central-loss',
    'scotoma',
    'custom',
];

type SliderRowProps = {
    label: string;
    value: number;
    min?: number;
    max?: number;
    step?: number;
    valueLabel?: string;
    onChange(value: number): void;
};

function getPrevalenceText(presetId: ColorVisionPresetId, t: TFunction): string | null {
    if (presetId === 'none') return null;
    if (presetId === 'custom') return t('occurrence.settingsDependent');
    const prevalence = findPrevalence(presetId);
    if (!prevalence) return t('prevalence.notAvailable');
    if (prevalence.rangePercent) {
        const values = {
            minimum: prevalence.rangePercent.minimum,
            maximum: prevalence.rangePercent.maximum,
        };
        return prevalence.displayScope === 'tritan-family'
            ? t('prevalence.tritanFamilyRange', values)
            : t('prevalence.range', values);
    }
    if (prevalence.representativePercent !== null) {
        return t('prevalence.representative', { value: prevalence.representativePercent });
    }
    if (prevalence.malePercent !== null && prevalence.femalePercent !== null) {
        return t('prevalence.sexSpecific', {
            male: prevalence.malePercent,
            female: prevalence.femalePercent,
        });
    }
    return t('prevalence.notAvailable');
}

function occurrenceText(occurrence: OccurrenceDisplay, t: TFunction): string {
    if (occurrence.kind === 'settings-dependent') return t('occurrence.settingsDependent');
    if (occurrence.kind === 'qualitative') return t(`occurrence.${occurrence.level}`);
    if (occurrence.kind === 'percent-range') {
        return t(`occurrence.${occurrence.context}`, {
            minimum: occurrence.minimum,
            maximum: occurrence.maximum,
        });
    }
    return t(`occurrence.${occurrence.context}`, { value: occurrence.percent });
}

function getVisualConditionOccurrenceText(
    group: 'low-vision' | 'visual-field',
    presetId: LowVisionPresetId | VisualFieldPresetId,
    t: TFunction
): string | null {
    if (presetId === 'none') return null;
    const record = findVisualConditionOccurrence(group, presetId);
    return record ? occurrenceText(record.occurrence, t) : t('prevalence.notAvailable');
}

function TwoLineOptionContent({ primary, secondary }: { primary: string; secondary: string | null }) {
    return (
        <Box
            component='span'
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 0.125,
                width: '100%',
                minWidth: 0,
            }}
        >
            <Typography component='span' variant='body2' noWrap sx={{ width: '100%', minWidth: 0 }}>
                {primary}
            </Typography>
            {secondary !== null && (
                <Typography
                    component='span'
                    variant='caption'
                    color='text.secondary'
                    sx={{ width: '100%', minWidth: 0, lineHeight: 1.35 }}
                >
                    {secondary}
                </Typography>
            )}
        </Box>
    );
}

function ColorOptionContent({
    presetId,
    customSource,
    t,
}: {
    presetId: ColorVisionPresetId;
    customSource?: ColorVisionSimulationId;
    t: TFunction;
}) {
    const primary =
        presetId === 'custom' && customSource && customSource !== 'none'
            ? t('simulations.customFrom', { source: t(`simulations.${customSource}`) })
            : t(`simulations.${presetId}`);
    return <TwoLineOptionContent primary={primary} secondary={getPrevalenceText(presetId, t)} />;
}

function LowVisionOptionContent({ presetId, t }: { presetId: LowVisionPresetId; t: TFunction }) {
    return (
        <TwoLineOptionContent
            primary={t(`lowVisionPresets.${presetId}`)}
            secondary={getVisualConditionOccurrenceText('low-vision', presetId, t)}
        />
    );
}

function VisualFieldOptionContent({ presetId, t }: { presetId: VisualFieldPresetId; t: TFunction }) {
    return (
        <TwoLineOptionContent
            primary={t(`visual.fields.${presetId}`)}
            secondary={getVisualConditionOccurrenceText('visual-field', presetId, t)}
        />
    );
}

function SliderRow({ label, value, min = 0, max = 1, step = 0.01, valueLabel, onChange }: SliderRowProps) {
    return (
        <Box>
            <Stack direction='row' sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
                <Typography variant='body2' color='text.secondary'>
                    {label}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                    {valueLabel ?? `${Math.round(value * 100)}%`}
                </Typography>
            </Stack>
            <Slider
                size='small'
                value={value}
                min={min}
                max={max}
                step={step}
                onChange={(_event, next) => onChange(next as number)}
                aria-label={label}
            />
        </Box>
    );
}

export default function SettingsView() {
    const { t, i18n } = useTranslation();
    const [languageAnchor, setLanguageAnchor] = React.useState<HTMLElement | null>(null);
    const settings = useAppStore(state => state.settings);
    const nativeStatus = useAppStore(state => state.nativeStatus);
    const appInfo = useAppStore(state => state.appInfo);
    const systemLanguage = useAppStore(state => state.systemLanguage);
    const saveSettings = useAppStore(state => state.saveSettings);

    if (!settings) return null;

    const commit = (next: AppSettings) => {
        void saveSettings(next);
    };
    const updateSimulation = (patch: Partial<AppSettings['simulation']>) => {
        commit({ ...settings, simulation: { ...settings.simulation, ...patch } });
    };
    const updateLowVision = (patch: Partial<LowVisionParameters>) => {
        updateSimulation({
            lowVisionPreset: 'custom',
            visual: { ...settings.simulation.visual, ...patch },
        });
    };
    const selectColorVisionPreset = (preset: ColorVisionPresetId) => {
        if (preset === 'custom') {
            updateSimulation({
                colorVisionPreset: 'custom',
                colorVision: editableColorVisionModel(settings.simulation.colorVision),
            });
            return;
        }
        updateSimulation({
            colorVisionPreset: preset,
            ...colorVisionParametersForPreset(preset),
        });
    };
    const updateColorVisionSeverity = (severity: number) => {
        updateSimulation({
            colorVisionPreset: 'custom',
            colorVision: editableColorVisionModel(settings.simulation.colorVision),
            severity,
        });
    };
    const updateVisualField = (patch: Partial<Omit<VisualParameters['visualField'], 'preset' | 'mode'>>) => {
        const current = settings.simulation.visual.visualField;
        const source = current.mode === 'none' ? { ...current, mode: 'tunnel' as const } : current;
        updateSimulation({
            visual: {
                ...settings.simulation.visual,
                visualField: { ...source, ...patch, preset: 'custom' },
            },
        });
    };
    const selectLowVisionPreset = (preset: LowVisionPresetId) => {
        if (preset === 'custom') {
            updateSimulation({ lowVisionPreset: preset });
            return;
        }
        updateSimulation({
            lowVisionPreset: preset,
            visual: {
                ...settings.simulation.visual,
                ...lowVisionParametersForPreset(preset),
            },
        });
    };
    const selectVisualFieldPreset = (preset: VisualFieldPresetId) => {
        const current = settings.simulation.visual.visualField;
        const visualField =
            preset === 'custom'
                ? {
                      ...(current.mode === 'none' ? { ...current, mode: 'tunnel' as const } : current),
                      preset: 'custom' as const,
                  }
                : visualFieldParametersForPreset(preset);
        updateSimulation({
            visual: {
                ...settings.simulation.visual,
                visualField,
            },
        });
    };
    const changeLanguage = (language: AppLanguagePreference) => {
        const resolved = language === 'system' ? systemLanguage : language;
        setLanguageAnchor(null);
        void i18n.changeLanguage(resolved);
        commit({ ...settings, language });
    };

    const prevalenceText = getPrevalenceText(settings.simulation.colorVisionPreset, t);
    const lowVisionOccurrenceText = getVisualConditionOccurrenceText(
        'low-vision',
        settings.simulation.lowVisionPreset,
        t
    );
    const visualFieldOccurrenceText = getVisualConditionOccurrenceText(
        'visual-field',
        settings.simulation.visual.visualField.preset,
        t
    );
    const visibleErrorCode = nativeStatus.permissionGranted === false ? 'PERMISSION_DENIED' : nativeStatus.errorCode;
    const hasNativeError =
        visibleErrorCode !== undefined || nativeStatus.state === 'error' || nativeStatus.state === 'unavailable';

    return (
        <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
            <Box
                sx={{
                    px: 1.25,
                    py: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    bgcolor: 'background.paper',
                    borderBottom: 1,
                    borderColor: 'divider',
                }}
            >
                <Box
                    sx={{
                        width: 32,
                        height: 32,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 2.5,
                        color: 'primary.contrastText',
                        bgcolor: 'primary.main',
                    }}
                >
                    <VisibilityRoundedIcon fontSize='small' />
                </Box>
                <Typography variant='subtitle2' noWrap sx={{ flexGrow: 1, ml: 0.5 }}>
                    {t('appTitle')}
                </Typography>
                <Tooltip title={t('actions.language')}>
                    <IconButton
                        aria-label={t('actions.language')}
                        size='small'
                        onClick={event => setLanguageAnchor(event.currentTarget)}
                    >
                        <TranslateRoundedIcon fontSize='small' />
                    </IconButton>
                </Tooltip>
                <Menu anchorEl={languageAnchor} open={Boolean(languageAnchor)} onClose={() => setLanguageAnchor(null)}>
                    {(['system', 'ja', 'en'] as const).map(language => (
                        <MenuItem
                            key={language}
                            selected={settings.language === language}
                            onClick={() => changeLanguage(language)}
                        >
                            {t(`languages.${language}`)}
                        </MenuItem>
                    ))}
                </Menu>
                <Tooltip title={t('actions.minimize')}>
                    <IconButton
                        aria-label={t('actions.minimize')}
                        size='small'
                        onClick={() => void window.accessibility_lens.minimize()}
                    >
                        <MinimizeRoundedIcon fontSize='small' />
                    </IconButton>
                </Tooltip>
                <Tooltip title={settings.window.maximized ? t('actions.restore') : t('actions.maximize')}>
                    <IconButton
                        aria-label={settings.window.maximized ? t('actions.restore') : t('actions.maximize')}
                        size='small'
                        onClick={() => void window.accessibility_lens.maximizeOrRestore()}
                    >
                        {settings.window.maximized ? (
                            <FullscreenExitRoundedIcon fontSize='small' />
                        ) : (
                            <FullscreenRoundedIcon fontSize='small' />
                        )}
                    </IconButton>
                </Tooltip>
                <Tooltip title={t('actions.closeSettings')}>
                    <IconButton
                        aria-label={t('actions.closeSettings')}
                        size='small'
                        onClick={() => void window.accessibility_lens.closeSettings()}
                    >
                        <CloseRoundedIcon fontSize='small' />
                    </IconButton>
                </Tooltip>
                <Tooltip title={t('actions.quit')}>
                    <IconButton
                        aria-label={t('actions.quit')}
                        size='small'
                        color='error'
                        onClick={() => void window.accessibility_lens.close()}
                    >
                        <PowerSettingsNewRoundedIcon fontSize='small' />
                    </IconButton>
                </Tooltip>
            </Box>

            <Box sx={{ flex: 1, overflowY: 'auto', px: 2, py: 2.25 }}>
                <Stack spacing={2}>
                    {hasNativeError && (
                        <Alert severity={visibleErrorCode === 'PERMISSION_DENIED' ? 'warning' : 'info'}>
                            <Typography variant='body2' sx={{ fontWeight: 700 }}>
                                {t(`errors.${visibleErrorCode ?? 'NATIVE_NOT_FOUND'}`)}
                            </Typography>
                            <Typography variant='caption'>
                                {t(
                                    visibleErrorCode === 'PERMISSION_DENIED'
                                        ? 'errors.permissionGuidance'
                                        : 'errors.guidance'
                                )}
                            </Typography>
                            {visibleErrorCode === 'PERMISSION_DENIED' && appInfo?.os === 'darwin' && (
                                <Button
                                    size='small'
                                    sx={{ mt: 1 }}
                                    onClick={() => void window.accessibility_lens.openScreenRecordingSettings()}
                                >
                                    {t('actions.openSystemSettings')}
                                </Button>
                            )}
                        </Alert>
                    )}

                    <Paper sx={{ p: 2 }}>
                        <Stack spacing={2.5}>
                            <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
                                <TuneRoundedIcon color='primary' fontSize='small' />
                                <Typography variant='subtitle2'>{t('settings.simulation')}</Typography>
                            </Stack>

                            <Stack spacing={1.5}>
                                <FormControl fullWidth size='small'>
                                    <InputLabel id='color-vision-label'>{t('settings.colorVision')}</InputLabel>
                                    <Select
                                        labelId='color-vision-label'
                                        label={t('settings.colorVision')}
                                        value={settings.simulation.colorVisionPreset}
                                        sx={{ '& .MuiSelect-select': { py: prevalenceText ? 0.625 : 1 } }}
                                        renderValue={value => (
                                            <ColorOptionContent
                                                presetId={value as ColorVisionPresetId}
                                                customSource={settings.simulation.colorVision}
                                                t={t}
                                            />
                                        )}
                                        onChange={event =>
                                            selectColorVisionPreset(event.target.value as ColorVisionPresetId)
                                        }
                                    >
                                        {COLOR_OPTIONS.map(option => (
                                            <MenuItem key={option} value={option}>
                                                <ColorOptionContent presetId={option} t={t} />
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                {settings.simulation.colorVisionPreset !== 'none' && (
                                    <SliderRow
                                        label={t('settings.severity')}
                                        value={settings.simulation.severity}
                                        onChange={updateColorVisionSeverity}
                                    />
                                )}
                            </Stack>

                            <Stack spacing={1.5}>
                                <FormControl fullWidth size='small'>
                                    <InputLabel id='low-vision-label'>{t('settings.lowVision')}</InputLabel>
                                    <Select
                                        labelId='low-vision-label'
                                        label={t('settings.lowVision')}
                                        value={settings.simulation.lowVisionPreset}
                                        sx={{ '& .MuiSelect-select': { py: lowVisionOccurrenceText ? 0.625 : 1 } }}
                                        renderValue={value => (
                                            <LowVisionOptionContent presetId={value as LowVisionPresetId} t={t} />
                                        )}
                                        onChange={event =>
                                            selectLowVisionPreset(event.target.value as LowVisionPresetId)
                                        }
                                    >
                                        {LOW_VISION_OPTIONS.map(option => (
                                            <MenuItem key={option} value={option}>
                                                <LowVisionOptionContent presetId={option} t={t} />
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                {settings.simulation.lowVisionPreset !== 'none' && (
                                    <Stack spacing={1.25}>
                                        <SliderRow
                                            label={t('visual.blur')}
                                            value={settings.simulation.visual.blurRadius}
                                            min={0}
                                            max={24}
                                            step={0.5}
                                            valueLabel={`${settings.simulation.visual.blurRadius.toFixed(1)} px`}
                                            onChange={blurRadius => updateLowVision({ blurRadius })}
                                        />
                                        <SliderRow
                                            label={t('visual.contrast')}
                                            value={settings.simulation.visual.contrastReduction}
                                            onChange={contrastReduction => updateLowVision({ contrastReduction })}
                                        />
                                        <SliderRow
                                            label={t('visual.brightness')}
                                            value={settings.simulation.visual.brightnessReduction}
                                            onChange={brightnessReduction => updateLowVision({ brightnessReduction })}
                                        />
                                        <SliderRow
                                            label={t('visual.saturation')}
                                            value={settings.simulation.visual.saturationReduction}
                                            onChange={saturationReduction => updateLowVision({ saturationReduction })}
                                        />
                                        <SliderRow
                                            label={t('visual.glare')}
                                            value={settings.simulation.visual.glare}
                                            onChange={glare => updateLowVision({ glare })}
                                        />
                                        <SliderRow
                                            label={t('visual.cataract')}
                                            value={settings.simulation.visual.cataract}
                                            onChange={cataract => updateLowVision({ cataract })}
                                        />
                                    </Stack>
                                )}
                            </Stack>

                            <Stack spacing={1.5}>
                                <FormControl fullWidth size='small'>
                                    <InputLabel id='visual-field-label'>{t('settings.visualField')}</InputLabel>
                                    <Select
                                        labelId='visual-field-label'
                                        label={t('settings.visualField')}
                                        value={settings.simulation.visual.visualField.preset}
                                        sx={{ '& .MuiSelect-select': { py: visualFieldOccurrenceText ? 0.625 : 1 } }}
                                        renderValue={value => (
                                            <VisualFieldOptionContent presetId={value as VisualFieldPresetId} t={t} />
                                        )}
                                        onChange={event =>
                                            selectVisualFieldPreset(event.target.value as VisualFieldPresetId)
                                        }
                                    >
                                        {VISUAL_FIELD_OPTIONS.map(preset => (
                                            <MenuItem key={preset} value={preset}>
                                                <VisualFieldOptionContent presetId={preset} t={t} />
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                {settings.simulation.visual.visualField.preset !== 'none' && (
                                    <Stack spacing={1.25}>
                                        <SliderRow
                                            label={t('visual.fieldSize')}
                                            value={settings.simulation.visual.visualField.size}
                                            min={0.05}
                                            onChange={size => updateVisualField({ size })}
                                        />
                                        <SliderRow
                                            label={t('visual.fieldOpacity')}
                                            value={settings.simulation.visual.visualField.opacity}
                                            onChange={opacity => updateVisualField({ opacity })}
                                        />
                                        <SliderRow
                                            label={t('visual.fieldFeather')}
                                            value={settings.simulation.visual.visualField.feather}
                                            min={0.01}
                                            max={0.5}
                                            onChange={feather => updateVisualField({ feather })}
                                        />
                                        <SliderRow
                                            label={t('visual.fieldCenterX')}
                                            value={settings.simulation.visual.visualField.centerX}
                                            onChange={centerX => updateVisualField({ centerX })}
                                        />
                                        <SliderRow
                                            label={t('visual.fieldCenterY')}
                                            value={settings.simulation.visual.visualField.centerY}
                                            onChange={centerY => updateVisualField({ centerY })}
                                        />
                                    </Stack>
                                )}
                            </Stack>
                        </Stack>
                    </Paper>
                </Stack>
            </Box>
        </Box>
    );
}
