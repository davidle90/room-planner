import Konva from 'konva';

import { editorConfig } from './config';
import { createRoom } from './room';
import { createFurnitureManager } from './furniture';
import { createHistory } from './history';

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

    const camera = {
        x: width / 2,
        y: height / 2,
        scale: editorConfig.camera.initialZoom,
    };

    // Grid layer.
    const gridLayer = new Konva.Layer({
        listening: false,
    });

    // Room and future drawing objects.
    const contentLayer = new Konva.Layer();

    stage.add(gridLayer);
    stage.add(contentLayer);

    const gridConfig = editorConfig.grid;
    const cameraConfig = editorConfig.camera;

    // Initial room dimensions.
    const initialWidthCm = options.initialWidthCm ?? 400;
    const initialHeightCm = options.initialHeightCm ?? 300;

    const history = createHistory({
        maxHistory: 50,
    });

    let previousHistoryState = null;

    // Structured floor plan data.
    const floorPlan = {
        version: 1,
        unit: 'cm',
        room: { id: 'room-1', width: initialWidthCm, height: initialHeightCm },
        walls: [],
        doors: [],
        windows: [],
        furniture: [],
    };

    // Create the room.
    const room = createRoom(
        contentLayer,
        initialWidthCm,
        initialHeightCm
    );

    let furniture = null;

    function getHistoryState() {
        const roomData = room.getData();

        return {
            version: 1,
            unit: 'cm',
            room: roomData.room,
            furniture: furniture.getData(),
        };
    }

    function recordChange() {
        const currentState = getHistoryState();

        if (previousHistoryState) {
            history.record(previousHistoryState);
        }

        previousHistoryState = currentState;
    }

    furniture = createFurnitureManager(
        contentLayer,
        initialWidthCm,
        initialHeightCm,
        {
            onChange: recordChange,
        }
    );

    Object.assign(floorPlan, room.getData());

    previousHistoryState = getHistoryState();

    function redrawGrid() {
        gridLayer.destroyChildren();

        const spacing = gridConfig.spacing;
        const scale = camera.scale;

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

        const worldPoint = {
            x: (pointer.x - camera.x) / camera.scale,
            y: (pointer.y - camera.y) / camera.scale,
        };

        camera.scale = clampedScale;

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

        if (event.evt.ctrlKey) {
            direction *= -1;
        }

        const factor = direction > 0
            ? cameraConfig.zoomStep
            : 1 / cameraConfig.zoomStep;

        zoomAt(camera.scale * factor, pointer);
    });

    // Pan using empty canvas space.
    let isPanning = false;
    let panStart = null;

    function startPanning(event) {
        if (event.target !== stage) {
            return;
        }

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

    const documentRef = container.ownerDocument;

    documentRef.addEventListener('mouseup', stopPanning);
    documentRef.addEventListener('touchend', stopPanning);

    // Update room measurements.
    function setRoomDimensions(widthCm, heightCm) {
        if (
            !Number.isInteger(widthCm) ||
            !Number.isInteger(heightCm) ||
            widthCm < 50 ||
            heightCm < 50 ||
            widthCm > 2000 ||
            heightCm > 2000
        ) {
            throw new Error('Invalid room dimensions.');
        }

        room.updateDimensions(widthCm, heightCm);
        furniture.updateRoomDimensions(widthCm, heightCm);

        Object.assign(floorPlan, room.getData());
    }

    function setWallThickness(thicknessCm) {
        room.updateWallThickness(thicknessCm);
        Object.assign(floorPlan, room.getData());
    }

    // Return a copy of the current project data.
    function getFloorPlan() {
        return {
            ...room.getData(),
            furniture: furniture.getData(),
        };
    }

    function validateLayout() {
        return furniture.getValidation();
    }

    function setFurnitureClearanceCm(value) {
        return furniture.setClearanceCm(value);
    }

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

        camera.x += deltaX;
        camera.y += deltaY;

        applyCamera();
    }

    function addFurnitureFromDrop(type, event) {
        return furniture.addFurnitureAtPointer(type, event);
    }

    function addFurnitureCentered(type) {
        return furniture.addFurnitureCentered(type);
    }

    function removeSelectedFurniture() {
        return furniture.removeSelectedFurniture();
    }

    function restoreHistoryState(state) {
        if (
            !state ||
            !state.room ||
            !Array.isArray(state.furniture)
        ) {
            console.error('Invalid history state:', state);
            return false;
        }

        const { width, height } = state.room;

        if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 50 ||
            height < 50 ||
            width > 2000 ||
            height > 2000
        ) {
            console.error('Invalid room dimensions in history:', state.room);
            return false;
        }

        room.updateDimensions(width, height);

        furniture.updateRoomDimensions(width, height);
        furniture.loadData(state.furniture);

        Object.assign(floorPlan, room.getData());

        previousHistoryState = getHistoryState();

        return true;
    }

    function loadFloorPlan(state) {
        if (
            !state ||
            !state.room ||
            !Array.isArray(state.furniture)
        ) {
            throw new Error('Den sparade planritningen har fel format.');
        }

        const { width, height } = state.room;

        if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 50 ||
            height < 50 ||
            width > 2000 ||
            height > 2000
        ) {
            throw new Error('Planritningen innehåller ogiltiga rumsdimensioner.');
        }

        room.updateDimensions(width, height);

        furniture.updateRoomDimensions(width, height);

        if (
            Array.isArray(state.walls) &&
            state.walls.length > 0 &&
            Number.isFinite(state.walls[0].thickness)
        ) {
            room.updateWallThickness(state.walls[0].thickness);
        }

        furniture.loadData(state.furniture);

        Object.assign(floorPlan, room.getData());

        history.clear();
        previousHistoryState = getHistoryState();

        contentLayer.batchDraw();

        return true;
    }

    function undo() {
        const currentState = getHistoryState();
        const previousState = history.undo(currentState);

        if (!previousState) {
            return false;
        }

        return restoreHistoryState(previousState);
    }

    function redo() {
        const currentState = getHistoryState();
        const nextState = history.redo(currentState);

        if (!nextState) {
            return false;
        }

        return restoreHistoryState(nextState);
    }

    function destroy() {
        stopPanning();

        documentRef.removeEventListener('mouseup', stopPanning);
        documentRef.removeEventListener('touchend', stopPanning);

        furniture.destroy();
        stage.destroy();
    }

    container.style.cursor = 'grab';

    applyCamera();

    return {
        stage,
        gridLayer,
        contentLayer,
        camera,
        room,
        resize,
        zoomIn,
        zoomOut,
        resetView,
        setRoomDimensions,
        setWallThickness,
        getFloorPlan,
        loadFloorPlan,
        addFurnitureFromDrop,
        addFurnitureCentered,
        removeSelectedFurniture,
        validateLayout,
        setFurnitureClearanceCm,
        undo,
        redo,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        destroy,
    };
}
