
import Konva from 'konva';

import { editorConfig } from './config';

export function createStage(container, options = {}) {
    if (!container) {
        throw new Error('Konva container was not found.');
    }

    let width = Math.max(1, container.clientWidth);
    let height = Math.max(1, container.clientHeight);

    const stage = new Konva.Stage({
        container,
        width,
        height,
    });

    // Camera state: position in screen pixels and zoom factor.
    const camera = {
        x: width / 2,
        y: height / 2,
        scale: editorConfig.camera.initialZoom,
    };

    // Grid layer is behind all drawing objects.
    const gridLayer = new Konva.Layer({
        listening: false,
    });

    // Future rooms, walls, doors and furniture go here.
    const contentLayer = new Konva.Layer();

    stage.add(gridLayer);
    stage.add(contentLayer);

    const gridConfig = editorConfig.grid;
    const cameraConfig = editorConfig.camera;

    function redrawGrid() {
        gridLayer.destroyChildren();

        const spacing = gridConfig.spacing;
        const scale = camera.scale;

        // Convert visible screen bounds into world coordinates.
        const left = -camera.x / scale - spacing;
        const right = (width - camera.x) / scale + spacing;

        const top = -camera.y / scale - spacing;
        const bottom = (height - camera.y) / scale + spacing;

        const startX = Math.floor(left / spacing) * spacing;
        const endX = Math.ceil(right / spacing) * spacing;

        const startY = Math.floor(top / spacing) * spacing;
        const endY = Math.ceil(bottom / spacing) * spacing;

        // Vertical grid lines.
        for (let x = startX; x <= endX; x += spacing) {
            const index = Math.round(x / spacing);
            const isMajor = index % gridConfig.majorEvery === 0;

            gridLayer.add(
                new Konva.Line({
                    points: [x, top, x, bottom],
                    stroke: isMajor
                        ? gridConfig.majorColor
                        : gridConfig.minorColor,
                    strokeWidth: gridConfig.lineWidth / scale,
                    listening: false,
                    perfectDrawEnabled: false,
                })
            );
        }

        // Horizontal grid lines.
        for (let y = startY; y <= endY; y += spacing) {
            const index = Math.round(y / spacing);
            const isMajor = index % gridConfig.majorEvery === 0;

            gridLayer.add(
                new Konva.Line({
                    points: [left, y, right, y],
                    stroke: isMajor
                        ? gridConfig.majorColor
                        : gridConfig.minorColor,
                    strokeWidth: gridConfig.lineWidth / scale,
                    listening: false,
                    perfectDrawEnabled: false,
                })
            );
        }

        gridLayer.batchDraw();
    }

    function applyCamera() {
        const transform = {
            x: camera.x,
            y: camera.y,
        };

        const scale = {
            x: camera.scale,
            y: camera.scale,
        };

        gridLayer.position(transform);
        contentLayer.position(transform);

        gridLayer.scale(scale);
        contentLayer.scale(scale);

        redrawGrid();

        options.onZoomChange?.(camera.scale);
    }

    function zoomAt(newScale, pointer) {
        const clampedScale = Math.min(
            cameraConfig.maxZoom,
            Math.max(cameraConfig.minZoom, newScale)
        );

        // Find the world coordinate beneath the pointer.
        const worldPoint = {
            x: (pointer.x - camera.x) / camera.scale,
            y: (pointer.y - camera.y) / camera.scale,
        };

        camera.scale = clampedScale;

        // Keep that world coordinate beneath the same pointer.
        camera.x = pointer.x - worldPoint.x * clampedScale;
        camera.y = pointer.y - worldPoint.y * clampedScale;

        applyCamera();
    }

    function zoomBy(factor) {
        zoomAt(camera.scale * factor, {
            x: width / 2,
            y: height / 2,
        });
    }

    function zoomIn() {
        zoomBy(cameraConfig.zoomStep);
    }

    function zoomOut() {
        zoomBy(1 / cameraConfig.zoomStep);
    }

    function resetView() {
        camera.x = width / 2;
        camera.y = height / 2;
        camera.scale = cameraConfig.initialZoom;

        applyCamera();
    }

    // Mouse wheel and trackpad zoom.
    stage.on('wheel', (event) => {
        event.evt.preventDefault();

        const pointer = stage.getPointerPosition();

        if (!pointer) {
            return;
        }

        let direction = event.evt.deltaY > 0 ? -1 : 1;

        // Trackpad pinch gestures may use Ctrl + wheel.
        if (event.evt.ctrlKey) {
            direction *= -1;
        }

        const factor = direction > 0
            ? cameraConfig.zoomStep
            : 1 / cameraConfig.zoomStep;

        zoomAt(camera.scale * factor, pointer);
    });

    // Pan by dragging empty canvas space.
    let isPanning = false;
    let panStart = null;

    function startPanning(event) {
        if (event.target !== stage) {
            return;
        }

        // Only use the left mouse button.
        if (
            event.evt.type === 'mousedown' &&
            event.evt.button !== 0
        ) {
            return;
        }

        const pointer = stage.getPointerPosition();

        if (!pointer) {
            return;
        }

        isPanning = true;

        panStart = {
            pointerX: pointer.x,
            pointerY: pointer.y,
            cameraX: camera.x,
            cameraY: camera.y,
        };

        container.style.cursor = 'grabbing';

        event.evt.preventDefault();
    }

    function movePanning(event) {
        if (!isPanning || !panStart) {
            return;
        }

        const pointer = stage.getPointerPosition();

        if (!pointer) {
            return;
        }

        camera.x = panStart.cameraX +
            pointer.x - panStart.pointerX;

        camera.y = panStart.cameraY +
            pointer.y - panStart.pointerY;

        applyCamera();

        event.evt.preventDefault();
    }

    function stopPanning() {
        if (!isPanning) {
            return;
        }

        isPanning = false;
        panStart = null;

        container.style.cursor = 'grab';
    }

    stage.on('mousedown touchstart', startPanning);
    stage.on('mousemove touchmove', movePanning);
    stage.on('mouseup touchend touchcancel', stopPanning);

    // Also stop panning if the mouse is released outside the canvas.
    const documentRef = container.ownerDocument;

    documentRef.addEventListener('mouseup', stopPanning);
    documentRef.addEventListener('touchend', stopPanning);

    // Responsive resizing.
    function resize(newWidth, newHeight) {
        newWidth = Math.max(1, newWidth);
        newHeight = Math.max(1, newHeight);

        const deltaX = (newWidth - width) / 2;
        const deltaY = (newHeight - height) / 2;

        width = newWidth;
        height = newHeight;

        stage.size({
            width,
            height,
        });

        // Keep the same world coordinate at the viewport center.
        camera.x += deltaX;
        camera.y += deltaY;

        applyCamera();
    }

    function destroy() {
        stopPanning();

        documentRef.removeEventListener('mouseup', stopPanning);
        documentRef.removeEventListener('touchend', stopPanning);

        stage.destroy();
    }

    container.style.cursor = 'grab';

    applyCamera();

    return {
        stage,
        gridLayer,
        contentLayer,
        camera,
        resize,
        zoomIn,
        zoomOut,
        resetView,
        destroy,
    };
}
