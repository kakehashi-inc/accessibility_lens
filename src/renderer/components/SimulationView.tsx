import React from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import OpenWithIcon from '@mui/icons-material/OpenWith';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import { useTranslation } from 'react-i18next';
import { SIMULATION_CONTROL_LAYOUT } from '@shared/simulation-controls';
import { hasActiveSimulation } from '@shared/settings';
import { useAppStore } from '../store/app-store';

export default function SimulationView() {
    const { t } = useTranslation();
    const settings = useAppStore(state => state.settings);
    const resizeState = React.useRef<{
        edge: 'left' | 'right';
        startX: number;
        startY: number;
        x: number;
        y: number;
        width: number;
        height: number;
    } | null>(null);

    const handleResizePointerDown = (edge: 'left' | 'right', event: React.PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        resizeState.current = {
            edge,
            startX: event.screenX,
            startY: event.screenY,
            x: window.screenX,
            y: window.screenY,
            width: window.innerWidth,
            height: window.innerHeight,
        };
    };

    const handleResizePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (!resizeState.current) return;
        const horizontalDelta = event.screenX - resizeState.current.startX;
        const verticalDelta = event.screenY - resizeState.current.startY;
        const fromLeft = resizeState.current.edge === 'left';
        const nextX = fromLeft ? resizeState.current.x + horizontalDelta : resizeState.current.x;
        const nextWidth = resizeState.current.width + (fromLeft ? -horizontalDelta : horizontalDelta);
        const nextHeight = resizeState.current.height + verticalDelta;
        void window.accessibility_lens.resizeSimulation({
            x: nextX,
            y: resizeState.current.y,
            width: nextWidth,
            height: nextHeight,
        });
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
                        borderRadius: 0,
                        color: 'common.white',
                        bgcolor: 'rgba(17, 25, 44, 0.78)',
                        backdropFilter: 'blur(16px)',
                        boxShadow: 3,
                        cursor: 'move',
                    }}
                >
                    <OpenWithIcon sx={{ fontSize: 22 }} />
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

            {(['left', 'right'] as const).map(edge => (
                <Tooltip
                    key={edge}
                    title={t('simulationWindow.resizeTooltip')}
                    placement={edge === 'left' ? 'right' : 'left'}
                >
                    <Box
                        component='button'
                        type='button'
                        data-interactive='true'
                        aria-label={t('simulationWindow.resize')}
                        onPointerDown={event => handleResizePointerDown(edge, event)}
                        onPointerMove={handleResizePointerMove}
                        onPointerUp={handleResizePointerUp}
                        onPointerCancel={handleResizePointerUp}
                        sx={{
                            pointerEvents: 'auto',
                            position: 'absolute',
                            [edge]: SIMULATION_CONTROL_LAYOUT.resize[edge],
                            bottom: SIMULATION_CONTROL_LAYOUT.resize.bottom,
                            width: SIMULATION_CONTROL_LAYOUT.resize.width,
                            height: SIMULATION_CONTROL_LAYOUT.resize.height,
                            p: 0,
                            border: 0,
                            borderRadius: 0,
                            color: simulationActive ? 'primary.main' : 'text.disabled',
                            bgcolor: 'transparent',
                            display: 'grid',
                            alignItems: 'end',
                            justifyItems: edge === 'left' ? 'start' : 'end',
                            cursor: edge === 'left' ? 'nesw-resize' : 'nwse-resize',
                            touchAction: 'none',
                            opacity: 0.78,
                            '&:hover': { opacity: 1 },
                            '&:focus-visible': { outline: '1px solid currentColor', outlineOffset: '-1px' },
                        }}
                    >
                        <Box
                            component='span'
                            sx={{
                                width: 16,
                                height: 16,
                                backgroundImage: `repeating-linear-gradient(${edge === 'left' ? '45deg' : '135deg'}, transparent 0 3px, currentColor 3px 5px)`,
                                clipPath:
                                    edge === 'left'
                                        ? 'polygon(0 0, 0 100%, 100% 100%)'
                                        : 'polygon(100% 0, 0 100%, 100% 100%)',
                            }}
                        />
                    </Box>
                </Tooltip>
            ))}
        </Box>
    );
}
