import React from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded';
import { useTranslation } from 'react-i18next';
import { SIMULATION_CONTROL_LAYOUT } from '@shared/simulation-controls';
import { hasActiveSimulation } from '@shared/settings';
import { useAppStore } from '../store/app-store';

export default function SimulationView() {
    const { t } = useTranslation();
    const settings = useAppStore(state => state.settings);
    const resizeState = React.useRef<{ startX: number; startY: number; width: number; height: number } | null>(null);

    const handleResizePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        resizeState.current = {
            startX: event.screenX,
            startY: event.screenY,
            width: window.innerWidth,
            height: window.innerHeight,
        };
    };

    const handleResizePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (!resizeState.current) return;
        const nextWidth = resizeState.current.width + event.screenX - resizeState.current.startX;
        const nextHeight = resizeState.current.height + event.screenY - resizeState.current.startY;
        void window.accessibility_lens.resizeSimulation({ x: 0, y: 0, width: nextWidth, height: nextHeight });
    };

    const handleResizePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        resizeState.current = null;
    };

    const simulationActive = settings ? hasActiveSimulation(settings.simulation) : false;

    return (
        <Box
            sx={{
                position: 'relative',
                width: '100vw',
                height: '100vh',
                pointerEvents: 'none',
                bgcolor: 'transparent',
                border: '1px solid',
                borderColor: simulationActive ? 'primary.main' : 'text.disabled',
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)',
            }}
        >
            <Tooltip title={t('simulationWindow.moveTooltip')} placement='right'>
                <Box
                    data-interactive='true'
                    aria-label={t('simulationWindow.move')}
                    sx={{
                        WebkitAppRegion: 'drag',
                        pointerEvents: 'auto',
                        position: 'absolute',
                        top: SIMULATION_CONTROL_LAYOUT.move.top,
                        left: SIMULATION_CONTROL_LAYOUT.move.left,
                        width: SIMULATION_CONTROL_LAYOUT.move.width,
                        height: SIMULATION_CONTROL_LAYOUT.move.height,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 2.5,
                        color: 'common.white',
                        bgcolor: 'rgba(17, 25, 44, 0.78)',
                        backdropFilter: 'blur(16px)',
                        boxShadow: 3,
                        cursor: 'move',
                    }}
                >
                    <DragIndicatorRoundedIcon fontSize='small' />
                </Box>
            </Tooltip>

            <Tooltip title={t('simulationWindow.settingsTooltip')} placement='left'>
                <IconButton
                    data-interactive='true'
                    aria-label={t('simulationWindow.settings')}
                    onClick={() => void window.accessibility_lens.openSettings()}
                    sx={{
                        pointerEvents: 'auto',
                        position: 'absolute',
                        top: SIMULATION_CONTROL_LAYOUT.settings.top,
                        right: SIMULATION_CONTROL_LAYOUT.settings.right,
                        width: SIMULATION_CONTROL_LAYOUT.settings.width,
                        height: SIMULATION_CONTROL_LAYOUT.settings.height,
                        color: 'common.white',
                        bgcolor: 'rgba(17, 25, 44, 0.78)',
                        backdropFilter: 'blur(16px)',
                        boxShadow: 3,
                        '&:hover': { bgcolor: 'rgba(49, 87, 213, 0.92)' },
                    }}
                >
                    <SettingsRoundedIcon fontSize='small' />
                </IconButton>
            </Tooltip>

            <Tooltip title={t('simulationWindow.resizeTooltip')} placement='left'>
                <IconButton
                    data-interactive='true'
                    aria-label={t('simulationWindow.resize')}
                    onPointerDown={handleResizePointerDown}
                    onPointerMove={handleResizePointerMove}
                    onPointerUp={handleResizePointerUp}
                    onPointerCancel={handleResizePointerUp}
                    sx={{
                        pointerEvents: 'auto',
                        position: 'absolute',
                        right: SIMULATION_CONTROL_LAYOUT.resize.right,
                        bottom: SIMULATION_CONTROL_LAYOUT.resize.bottom,
                        width: SIMULATION_CONTROL_LAYOUT.resize.width,
                        height: SIMULATION_CONTROL_LAYOUT.resize.height,
                        color: 'common.white',
                        bgcolor: 'rgba(17, 25, 44, 0.78)',
                        backdropFilter: 'blur(16px)',
                        boxShadow: 3,
                        cursor: 'nwse-resize',
                        touchAction: 'none',
                        '&:hover': { bgcolor: 'rgba(49, 87, 213, 0.92)' },
                    }}
                >
                    <OpenInFullRoundedIcon sx={{ transform: 'rotate(90deg)', fontSize: 19 }} />
                </IconButton>
            </Tooltip>
        </Box>
    );
}
