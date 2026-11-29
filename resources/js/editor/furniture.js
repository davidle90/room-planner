import Konva from 'konva';

import { cmToCanvasUnits, canvasUnitsToCm } from './units';
import { FURNITURE_CATALOG } from './furniture-catalog';

import {
    getFurniturePolygon,
    polygonsIntersect,
    isFurnitureInsideRoom,
    validateFurnitureLayout,
} from './collision';

const MIN_FURNITURE_SIZE_CM = 20;
const DEFAULT_CLEARANCE_CM = 0;
const PLACEMENT_SEARCH_STEP_CM = 10;

export function createFurnitureManager(
    layer,
    roomWidthCm,
    roomHeightCm,
    options = {}
) {
    const furnitureGroup = new Konva.Group();
    layer.add(furnitureGroup);

    const transformer = new Konva.Transformer({
        nodes: [],
        rotateEnabled: true,
        resizeEnabled: true,
        flipEnabled: false,
        keepRatio: false,
        rotationSnaps: [0, 90, 180, 270],
        rotationSnapTolerance: 5,
        enabledAnchors: [
            'top-left',
            'top-center',
            'top-right',
            'middle-left',
            'middle-right',
            'bottom-left',
            'bottom-center',
            'bottom-right',
        ],
        anchorSize: 9,
        borderStroke: '#2563eb',
        anchorStroke: '#2563eb',
        anchorFill: '#ffffff',
        padding: 3,

        boundBoxFunc(oldBox, newBox) {
            if (
                Math.abs(newBox.width) <
                    cmToCanvasUnits(MIN_FURNITURE_SIZE_CM) ||
                Math.abs(newBox.height) <
                    cmToCanvasUnits(MIN_FURNITURE_SIZE_CM)
            ) {
                return oldBox;
            }

            return newBox;
        },
    });

    layer.add(transformer);

    let roomWidth = roomWidthCm;
    let roomHeight = roomHeightCm;
    let nextId = 1;
    let selectedId = null;

    let clearanceCm = Math.max(
        0,
        Number(options.clearanceCm ?? DEFAULT_CLEARANCE_CM)
    );

    let onChange = options.onChange ?? null;

    const items = new Map();
    const nodes = new Map();
    const lastValidGeometry = new Map();

    const NORMAL_STROKE = '#475569';
    const COLLISION_STROKE = '#dc2626';
    const CLEARANCE_STROKE = '#d97706';

    function positionFurnitureGroup() {
        furnitureGroup.position({
            x: -cmToCanvasUnits(roomWidth) / 2,
            y: -cmToCanvasUnits(roomHeight) / 2,
        });
    }

    function updateNodeGeometry(item, node) {
        const rect = node.findOne('.furniture-body');
        const label = node.findOne('.furniture-label');

        const width = cmToCanvasUnits(item.widthCm);
        const height = cmToCanvasUnits(item.heightCm);

        rect.width(width);
        rect.height(height);

        label.width(Math.max(10, width - 6));
        label.position({
            x: 3,
            y: Math.max(3, height / 2 - 9),
        });

        node.offset({
            x: width / 2,
            y: height / 2,
        });

        node.position({
            x: cmToCanvasUnits(item.xCm + item.widthCm / 2),
            y: cmToCanvasUnits(item.yCm + item.heightCm / 2),
        });

        node.rotation(item.rotation || 0);
        node.scale({ x: 1, y: 1 });
    }

    function readNodeGeometry(item, node) {
        const rect = node.findOne('.furniture-body');

        const scaleX = Math.abs(node.scaleX());
        const scaleY = Math.abs(node.scaleY());

        item.widthCm = Math.max(
            MIN_FURNITURE_SIZE_CM,
            canvasUnitsToCm(rect.width() * scaleX)
        );

        item.heightCm = Math.max(
            MIN_FURNITURE_SIZE_CM,
            canvasUnitsToCm(rect.height() * scaleY)
        );

        item.rotation = ((node.rotation() % 360) + 360) % 360;

        item.xCm =
            canvasUnitsToCm(node.x()) - item.widthCm / 2;

        item.yCm =
            canvasUnitsToCm(node.y()) - item.heightCm / 2;
    }

    function saveValidGeometry(item) {
        lastValidGeometry.set(item.id, {
            xCm: item.xCm,
            yCm: item.yCm,
            widthCm: item.widthCm,
            heightCm: item.heightCm,
            rotation: item.rotation,
        });
    }

    function restoreValidGeometry(item) {
        const previous = lastValidGeometry.get(item.id);

        if (!previous) {
            return;
        }

        Object.assign(item, previous);

        const node = nodes.get(item.id);

        if (node) {
            updateNodeGeometry(item, node);
        }
    }

    function getValidation() {
        return validateFurnitureLayout(
            Array.from(items.values()),
            {
                width: roomWidth,
                height: roomHeight,
            },
            {
                clearanceCm,
            }
        );
    }

    function applyValidationStyles(result = getValidation()) {
        const invalidIds = new Set();
        const warningIds = new Set();

        for (const violation of result.violations) {
            invalidIds.add(violation.itemId);
        }

        for (const collision of result.collisions) {
            invalidIds.add(collision.itemA);
            invalidIds.add(collision.itemB);
        }

        for (const warning of result.clearanceWarnings) {
            warningIds.add(warning.itemA);
            warningIds.add(warning.itemB);
        }

        for (const [id, node] of nodes) {
            const rect = node.findOne('.furniture-body');

            if (invalidIds.has(id)) {
                rect.stroke(COLLISION_STROKE);
                rect.strokeWidth(3);
            } else if (warningIds.has(id)) {
                rect.stroke(CLEARANCE_STROKE);
                rect.strokeWidth(3);
            } else {
                rect.stroke(NORMAL_STROKE);
                rect.strokeWidth(1.5);
            }
        }

        layer.batchDraw();

        return result;
    }

    function refreshValidationStyles() {
        return applyValidationStyles(getValidation());
    }

    function notifyChange() {
        if (typeof onChange === 'function') {
            onChange();
        }
    }

    function commitOrRestore(item, node) {
        const isValid = isCandidateValid(item, item.id);

        if (!isValid) {
            restoreValidGeometry(item);
        } else {
            saveValidGeometry(item);
            updateNodeGeometry(item, node);
        }

        const validation = applyValidationStyles();
        transformer.forceUpdate();
        layer.batchDraw();

        return validation;
    }

    function createFurnitureNode(item) {
        const width = cmToCanvasUnits(item.widthCm);
        const height = cmToCanvasUnits(item.heightCm);

        const node = new Konva.Group({
            id: item.id,
            draggable: true,
        });

        const rect = new Konva.Rect({
            name: 'furniture-body',
            x: 0,
            y: 0,
            width,
            height,
            fill: item.color,
            stroke: NORMAL_STROKE,
            strokeWidth: 1.5,
            cornerRadius: 4,
            listening: true,
        });

        const label = new Konva.Text({
            name: 'furniture-label',
            x: 3,
            y: Math.max(3, height / 2 - 9),
            width: Math.max(10, width - 6),
            text: item.name,
            fontSize: 13,
            fontFamily: 'Arial',
            fill: '#1e293b',
            align: 'center',
            listening: false,
        });

        node.add(rect);
        node.add(label);

        node.on('click tap', () => {
            selectFurniture(item.id);
        });

        node.on('mouseenter', () => {
            document.body.style.cursor = 'move';
        });

        node.on('mouseleave', () => {
            document.body.style.cursor = 'default';
        });

        node.on('dragstart', () => {
            saveValidGeometry(item);
        });

        node.on('dragmove', () => {
            readNodeGeometry(item, node);
            refreshValidationStyles();
        });

        node.on('dragend', () => {
            readNodeGeometry(item, node);

            const validation = commitOrRestore(item, node);

            if (validation.valid) {
                notifyChange();
            }
        });

        node.on('transformstart', () => {
            saveValidGeometry(item);
        });

        node.on('transform', () => {
            readNodeGeometry(item, node);
            refreshValidationStyles();
        });

        node.on('transformend', () => {
            readNodeGeometry(item, node);

            // Store dimensions and rotation before resetting scale.
            node.scale({ x: 1, y: 1 });

            const validation = commitOrRestore(item, node);

            if (validation.valid) {
                notifyChange();
            }
        });

        furnitureGroup.add(node);

        updateNodeGeometry(item, node);

        nodes.set(item.id, node);

        return node;
    }

    function selectFurniture(id) {
        if (!items.has(id)) {
            return;
        }

        selectedId = id;

        const node = nodes.get(id);

        transformer.nodes([node]);
        transformer.moveToTop();

        layer.batchDraw();
    }

    function deselectFurniture() {
        selectedId = null;
        transformer.nodes([]);
        layer.batchDraw();
    }

    const stage = layer.getStage();

    stage.on(
        'mousedown.furnitureSelection touchstart.furnitureSelection',
        (event) => {
            if (event.target === stage) {
                deselectFurniture();
            }
        }
    );

    function isCandidateValid(candidate, excludeId = null) {
        if (
            !isFurnitureInsideRoom(
                candidate,
                roomWidth,
                roomHeight
            )
        ) {
            return false;
        }

        const candidatePolygon = getFurniturePolygon(candidate);

        for (const existing of items.values()) {
            if (existing.id === excludeId) {
                continue;
            }

            const existingPolygon = getFurniturePolygon(existing);

            if (polygonsIntersect(candidatePolygon, existingPolygon)) {
                return false;
            }
        }

        return true;
    }

    function findAvailablePosition(
        widthCm,
        heightCm,
        preferredX,
        preferredY
    ) {
        const maxX = roomWidth - widthCm;
        const maxY = roomHeight - heightCm;

        if (maxX < 0 || maxY < 0) {
            return null;
        }

        const startX = Math.max(0, Math.min(preferredX, maxX));
        const startY = Math.max(0, Math.min(preferredY, maxY));

        const initialCandidate = {
            xCm: startX,
            yCm: startY,
            widthCm,
            heightCm,
            rotation: 0,
        };

        if (isCandidateValid(initialCandidate)) {
            return { xCm: startX, yCm: startY };
        }

        const step = PLACEMENT_SEARCH_STEP_CM;
        const maxRadius = Math.ceil(
            Math.max(roomWidth, roomHeight) / step
        );

        const tested = new Set();

        for (let radius = 1; radius <= maxRadius; radius++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    if (
                        Math.max(Math.abs(dx), Math.abs(dy)) !== radius
                    ) {
                        continue;
                    }

                    const xCm = Math.max(
                        0,
                        Math.min(startX + dx * step, maxX)
                    );

                    const yCm = Math.max(
                        0,
                        Math.min(startY + dy * step, maxY)
                    );

                    const key = `${xCm}:${yCm}`;

                    if (tested.has(key)) {
                        continue;
                    }

                    tested.add(key);

                    const candidate = {
                        xCm,
                        yCm,
                        widthCm,
                        heightCm,
                        rotation: 0,
                    };

                    if (isCandidateValid(candidate)) {
                        return { xCm, yCm };
                    }
                }
            }
        }

        return null;
    }

    function addFurniture(type, xCm, yCm) {
        const definition = FURNITURE_CATALOG[type];

        if (!definition) {
            throw new Error(`Unknown furniture type: ${type}`);
        }

        const position = findAvailablePosition(
            definition.widthCm,
            definition.heightCm,
            xCm,
            yCm
        );

        if (!position) {
            throw new Error(
                `No valid space is available for ${definition.name}.`
            );
        }

        const item = {
            id: `furniture-${nextId++}`,
            type: definition.type,
            name: definition.name,
            xCm: position.xCm,
            yCm: position.yCm,
            widthCm: definition.widthCm,
            heightCm: definition.heightCm,
            rotation: 0,
            color: definition.color,
        };

        items.set(item.id, item);

        createFurnitureNode(item);
        saveValidGeometry(item);
        selectFurniture(item.id);

        refreshValidationStyles();
        notifyChange();

        return item;
    }

    function addFurnitureCentered(type) {
        const definition = FURNITURE_CATALOG[type];

        if (!definition) {
            throw new Error(`Unknown furniture type: ${type}`);
        }

        return addFurniture(
            type,
            (roomWidth - definition.widthCm) / 2,
            (roomHeight - definition.heightCm) / 2
        );
    }

    function addFurnitureAtPointer(type, event) {
        const currentStage = layer.getStage();

        currentStage.setPointersPositions(event);

        const pointer = furnitureGroup.getRelativePointerPosition();

        if (!pointer) {
            throw new Error(
                'Could not determine the furniture drop position.'
            );
        }

        const definition = FURNITURE_CATALOG[type];

        if (!definition) {
            throw new Error(`Unknown furniture type: ${type}`);
        }

        return addFurniture(
            type,
            canvasUnitsToCm(pointer.x) - definition.widthCm / 2,
            canvasUnitsToCm(pointer.y) - definition.heightCm / 2
        );
    }

    function updateRoomDimensions(widthCm, heightCm) {
        roomWidth = widthCm;
        roomHeight = heightCm;

        positionFurnitureGroup();

        // Do not silently resize or move existing furniture.
        // Items that no longer fit are marked as invalid.
        refreshValidationStyles();

        transformer.forceUpdate();
        layer.batchDraw();
    }

    function setClearanceCm(value) {
        const parsed = Number(value);

        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
            throw new Error(
                'Clearance must be a number between 0 and 500 cm.'
            );
        }

        clearanceCm = parsed;

        return refreshValidationStyles();
    }

    function getData() {
        return Array.from(items.values()).map((item) => ({ ...item }));
    }

    function getSelectedId() {
        return selectedId;
    }

    function removeSelectedFurniture() {
        if (!selectedId || !items.has(selectedId)) {
            return false;
        }

        const id = selectedId;
        const node = nodes.get(id);

        transformer.nodes([]);

        if (node) {
            node.destroy();
        }

        items.delete(id);
        nodes.delete(id);
        lastValidGeometry.delete(id);

        selectedId = null;

        refreshValidationStyles();
        transformer.forceUpdate();
        layer.batchDraw();

        notifyChange();

        return true;
    }

    function clearFurniture() {
        transformer.nodes([]);

        for (const node of nodes.values()) {
            node.destroy();
        }

        items.clear();
        nodes.clear();
        lastValidGeometry.clear();

        selectedId = null;
    }

    function loadData(data = []) {
        clearFurniture();

        for (const source of data) {
            const item = {
                ...source,
            };

            items.set(item.id, item);

            createFurnitureNode(item);
            saveValidGeometry(item);

            const numericId = Number(
                String(item.id).replace('furniture-', '')
            );

            if (Number.isFinite(numericId)) {
                nextId = Math.max(nextId, numericId + 1);
            }
        }

        refreshValidationStyles();
        layer.batchDraw();
    }

    function destroy() {
        stage.off('.furnitureSelection');

        transformer.destroy();
        furnitureGroup.destroy();

        items.clear();
        nodes.clear();
        lastValidGeometry.clear();
    }

    positionFurnitureGroup();

    return {
        addFurniture,
        addFurnitureCentered,
        addFurnitureAtPointer,
        updateRoomDimensions,
        selectFurniture,
        deselectFurniture,
        removeSelectedFurniture,
        getSelectedId,
        getData,
        getValidation,
        refreshValidationStyles,
        setClearanceCm,
        setOnChange(callback) {
            onChange = typeof callback === 'function'
                ? callback
                : null;
        },
        clearFurniture,
        loadData,
        destroy,
    };
}
