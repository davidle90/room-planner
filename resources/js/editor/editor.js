import { createStage } from './stage';
import {
    saveCurrentProject,
    loadCurrentProject,
} from './storage';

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

    const deleteFurnitureButton = root.querySelector(
        '[data-editor-delete-furniture]'
    );

    const undoButton = root.querySelector('[data-editor-undo]');
    const redoButton = root.querySelector('[data-editor-redo]');

    const saveLocalButton = root.querySelector(
        '[data-editor-save-local]'
    );

    const loadLocalButton = root.querySelector(
        '[data-editor-load-local]'
    );

    const storageStatus = root.querySelector(
        '[data-editor-storage-status]'
    );

    const initialWidthCm = Number.parseInt(
        root.dataset.widthCm,
        10
    );

    const initialHeightCm = Number.parseInt(
        root.dataset.heightCm,
        10
    );

    const editor = createStage(container, {
        initialWidthCm: Number.isInteger(initialWidthCm)
            ? initialWidthCm
            : 400,

        initialHeightCm: Number.isInteger(initialHeightCm)
            ? initialHeightCm
            : 300,

        onZoomChange(scale) {
            if (zoomLabel) {
                zoomLabel.textContent =
                    `${Math.round(scale * 100)}%`;
            }
        },
    });

    // Responsive canvas sizing.
    const resizeObserver = new ResizeObserver(() => {
        editor.resize(
            container.clientWidth,
            container.clientHeight
        );
    });

    resizeObserver.observe(container);

    // Manage event listeners.
    const abortController = new AbortController();

    const listenerOptions = {
        signal: abortController.signal,
    };

    // Zoom controls.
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

    deleteFurnitureButton?.addEventListener(
        'click',
        () => {
            editor.removeSelectedFurniture();
        },
        listenerOptions
    );

    undoButton?.addEventListener(
        'click',
        () => {
            editor.undo();
        },
        listenerOptions
    );

    redoButton?.addEventListener(
        'click',
        () => {
            editor.redo();
        },
        listenerOptions
    );

    saveLocalButton?.addEventListener(
        'click',
        async () => {
            if (storageStatus) {
                storageStatus.textContent = 'Sparar...';
            }

            try {
                const floorPlan = editor.getFloorPlan();

                const record = await saveCurrentProject(floorPlan);

                const savedTime = new Date(
                    record.savedAt
                ).toLocaleTimeString('sv-SE', {
                    hour: '2-digit',
                    minute: '2-digit',
                });

                if (storageStatus) {
                    storageStatus.textContent =
                        `Sparad lokalt kl. ${savedTime}`;
                }

                console.log('Planritning sparad lokalt:', record);
            } catch (error) {
                console.error('Kunde inte spara lokalt:', error);

                if (storageStatus) {
                    storageStatus.textContent =
                        'Kunde inte spara planritningen.';
                }
            }
        },
        listenerOptions
    );

    loadLocalButton?.addEventListener(
        'click',
        async () => {
            if (storageStatus) {
                storageStatus.textContent = 'Laddar...';
            }

            try {
                const record = await loadCurrentProject();

                if (!record) {
                    if (storageStatus) {
                        storageStatus.textContent =
                            'Ingen lokalt sparad planritning hittades.';
                    }

                    return;
                }

                editor.loadFloorPlan(record.data);

                const savedTime = new Date(
                    record.savedAt
                ).toLocaleString('sv-SE');

                if (storageStatus) {
                    storageStatus.textContent =
                        `Senast sparad: ${savedTime}`;
                }

                console.log('Planritning laddad:', record);
            } catch (error) {
                console.error('Kunde inte ladda lokalt:', error);

                if (storageStatus) {
                    storageStatus.textContent =
                        'Kunde inte läsa den sparade planritningen.';
                }
            }
        },
        listenerOptions
    );

    // Receive validated room dimensions from Livewire.
    window.addEventListener(
        'room-dimensions-updated',
        (event) => {
            const widthCm = Number(event.detail.widthCm);
            const heightCm = Number(event.detail.heightCm);

            try {
                editor.setRoomDimensions(
                    widthCm,
                    heightCm
                );
            } catch (error) {
                console.error(
                    'Could not update room dimensions:',
                    error
                );
            }
        },
        listenerOptions
    );

    window.addEventListener(
        'wall-thickness-updated',
        (event) => {
            const thicknessCm = Number(event.detail.thicknessCm);

            try {
                editor.setWallThickness(thicknessCm);
                console.log('Updated wall thickness:', thicknessCm);
            } catch (error) {
                console.error('Could not update wall thickness:', error);
            }
        },
        listenerOptions
    );

    // Start dragging a furniture item from the HTML library.
    root.addEventListener(
        'dragstart',
        (event) => {
            const item = event.target.closest('[data-furniture-item]');

            if (!item) return;

            event.dataTransfer.setData(
                'application/x-furniture-type',
                item.dataset.furnitureItem
            );

            event.dataTransfer.effectAllowed = 'copy';
        },
        listenerOptions
    );

    // Allow furniture to be dropped onto the canvas.
    container.addEventListener(
        'dragover',
        (event) => {
            event.preventDefault();

            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'copy';
            }
        },
        listenerOptions
    );

    // Create the furniture item at the pointer position.
    container.addEventListener(
        'drop',
        (event) => {
            event.preventDefault();

            const type = event.dataTransfer.getData(
                'application/x-furniture-type'
            );

            if (!type) return;

            try {
                editor.addFurnitureFromDrop(type, event);
                console.log('Furniture added:', type);
            } catch (error) {
                console.error('Could not add furniture:', error);
            }
        },
        listenerOptions
    );

    // Click is an accessible alternative to dragging.
    root.addEventListener(
        'click',
        (event) => {
            const item = event.target.closest('[data-furniture-item]');

            if (!item) return;

            try {
                editor.addFurnitureCentered(item.dataset.furnitureItem);
            } catch (error) {
                console.error('Could not add furniture:', error);
            }
        },
        listenerOptions
    );

    function handleKeyDown(event) {
        const target = event.target;

        if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement ||
            target?.isContentEditable
        ) {
            return;
        }

        if (
            event.key === 'Delete' ||
            event.key === 'Backspace'
        ) {
            const removed = editor.removeSelectedFurniture();

            if (removed) {
                event.preventDefault();
            }

            return;
        }

        const modifier = event.ctrlKey || event.metaKey;

        if (!modifier) {
            return;
        }

        if (event.key.toLowerCase() === 'z') {
            event.preventDefault();

            if (event.shiftKey) {
                editor.redo();
            } else {
                editor.undo();
            }

            return;
        }

        if (event.key.toLowerCase() === 'y') {
            event.preventDefault();
            editor.redo();
        }
    }

    document.addEventListener(
        'keydown',
        handleKeyDown,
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

    console.log(
        'Initial floor plan:',
        editor.getFloorPlan()
    );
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
