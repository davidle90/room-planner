
import { createStage } from './stage';

const activeEditors = new Map();

function initializeEditor(container) {
    if (!container || activeEditors.has(container)) {
        return;
    }

    const root = container.closest('[data-floor-plan-root]');

    if (!root) {
        console.error('Editor root was not found.');
        return;
    }

    const zoomLabel = root.querySelector(
        '[data-editor-zoom-level]'
    );

    const zoomInButton = root.querySelector(
        '[data-editor-zoom-in]'
    );

    const zoomOutButton = root.querySelector(
        '[data-editor-zoom-out]'
    );

    const resetButton = root.querySelector(
        '[data-editor-reset]'
    );

    const editor = createStage(container, {
        onZoomChange(scale) {
            if (zoomLabel) {
                zoomLabel.textContent =
                    `${Math.round(scale * 100)}%`;
            }
        },
    });

    const resizeObserver = new ResizeObserver(() => {
        editor.resize(
            container.clientWidth,
            container.clientHeight
        );
    });

    resizeObserver.observe(container);

    const abortController = new AbortController();
    const listenerOptions = {
        signal: abortController.signal,
    };

    zoomInButton?.addEventListener(
        'click',
        editor.zoomIn,
        listenerOptions
    );

    zoomOutButton?.addEventListener(
        'click',
        editor.zoomOut,
        listenerOptions
    );

    resetButton?.addEventListener(
        'click',
        editor.resetView,
        listenerOptions
    );

    function cleanup() {
        resizeObserver.disconnect();

        abortController.abort();

        editor.destroy();

        activeEditors.delete(container);
    }

    activeEditors.set(container, cleanup);

    console.log('Får det plats? editor initialized.');
}

function initializeAllEditors() {
    document
        .querySelectorAll('[data-floor-plan-editor]')
        .forEach(initializeEditor);
}

function cleanupAllEditors() {
    for (const cleanup of activeEditors.values()) {
        cleanup();
    }
}

document.addEventListener(
    'DOMContentLoaded',
    initializeAllEditors
);

document.addEventListener(
    'livewire:navigated',
    initializeAllEditors
);

document.addEventListener(
    'livewire:navigating',
    cleanupAllEditors
);
