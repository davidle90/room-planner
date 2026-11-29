import Konva from 'konva';
import { cmToCanvasUnits, canvasUnitsToCm } from './units';
import { FURNITURE_CATALOG } from './furniture-catalog';

const MIN_FURNITURE_SIZE_CM = 20;

export function createFurnitureManager(layer, roomWidthCm, roomHeightCm) {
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
                Math.abs(newBox.width) < cmToCanvasUnits(MIN_FURNITURE_SIZE_CM) ||
                Math.abs(newBox.height) < cmToCanvasUnits(MIN_FURNITURE_SIZE_CM)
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

    const items = new Map();
    const nodes = new Map();

    function positionFurnitureGroup() {
        furnitureGroup.position({
            x: -cmToCanvasUnits(roomWidth) / 2,
            y: -cmToCanvasUnits(roomHeight) / 2,
        });
    }

    function clampPosition(x, y, width, height) {
        return {
            x: Math.max(0, Math.min(x, Math.max(0, roomWidth - width))),
            y: Math.max(0, Math.min(y, Math.max(0, roomHeight - height))),
        };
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
            stroke: '#475569',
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

        node.on('dragmove', () => {
            const position = node.position();

            const xCm = canvasUnitsToCm(position.x) - item.widthCm / 2;
            const yCm = canvasUnitsToCm(position.y) - item.heightCm / 2;

            const clamped = clampPosition(
                xCm,
                yCm,
                item.widthCm,
                item.heightCm
            );

            node.position({
                x: cmToCanvasUnits(clamped.x + item.widthCm / 2),
                y: cmToCanvasUnits(clamped.y + item.heightCm / 2),
            });
        });

        node.on('dragend', () => {
            saveNodeGeometry(item, node);
        });

        node.on('transformend', () => {
            const rect = node.findOne('.furniture-body');

            const scaleX = node.scaleX();
            const scaleY = node.scaleY();

            item.widthCm = Math.max(
                MIN_FURNITURE_SIZE_CM,
                canvasUnitsToCm(rect.width() * scaleX)
            );

            item.heightCm = Math.max(
                MIN_FURNITURE_SIZE_CM,
                canvasUnitsToCm(rect.height() * scaleY)
            );

            item.rotation = ((node.rotation() % 360) + 360) % 360;

            item.xCm = canvasUnitsToCm(node.x()) - item.widthCm / 2;
            item.yCm = canvasUnitsToCm(node.y()) - item.heightCm / 2;

            node.scale({ x: 1, y: 1 });

            updateNodeGeometry(item, node);
            saveNodeGeometry(item, node);

            transformer.forceUpdate();
            layer.batchDraw();
        });

        furnitureGroup.add(node);

        updateNodeGeometry(item, node);

        nodes.set(item.id, node);

        return node;
    }

    function saveNodeGeometry(item, node) {
        const position = node.position();

        item.xCm = canvasUnitsToCm(position.x) - item.widthCm / 2;
        item.yCm = canvasUnitsToCm(position.y) - item.heightCm / 2;
        item.rotation = ((node.rotation() % 360) + 360) % 360;

        const clamped = clampPosition(
            item.xCm,
            item.yCm,
            item.widthCm,
            item.heightCm
        );

        item.xCm = clamped.x;
        item.yCm = clamped.y;

        node.position({
            x: cmToCanvasUnits(item.xCm + item.widthCm / 2),
            y: cmToCanvasUnits(item.yCm + item.heightCm / 2),
        });

        layer.batchDraw();
    }

    function selectFurniture(id) {
        if (!items.has(id)) return;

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

    // Clicking an empty area of the stage clears selection.
    const stage = layer.getStage();

    stage.on('mousedown.furnitureSelection touchstart.furnitureSelection', (event) => {
        if (event.target === stage) {
            deselectFurniture();
        }
    });

    function addFurniture(type, xCm, yCm) {
        const definition = FURNITURE_CATALOG[type];

        if (!definition) {
            throw new Error(`Unknown furniture type: ${type}`);
        }

        if (
            definition.widthCm > roomWidth ||
            definition.heightCm > roomHeight
        ) {
            throw new Error(
                `${definition.name} does not fit inside this room.`
            );
        }

        const position = clampPosition(
            xCm,
            yCm,
            definition.widthCm,
            definition.heightCm
        );

        const item = {
            id: `furniture-${nextId++}`,
            type: definition.type,
            name: definition.name,
            xCm: position.x,
            yCm: position.y,
            widthCm: definition.widthCm,
            heightCm: definition.heightCm,
            rotation: 0,
            color: definition.color,
        };

        items.set(item.id, item);

        createFurnitureNode(item);
        selectFurniture(item.id);

        layer.batchDraw();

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
            throw new Error('Could not determine the furniture drop position.');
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

        for (const [id, item] of items) {
            const position = clampPosition(
                item.xCm,
                item.yCm,
                item.widthCm,
                item.heightCm
            );

            item.xCm = position.x;
            item.yCm = position.y;

            const node = nodes.get(id);

            if (node) {
                updateNodeGeometry(item, node);
            }
        }

        transformer.forceUpdate();
        layer.batchDraw();
    }

    function getData() {
        return Array.from(items.values()).map(item => ({ ...item }));
    }

    function getSelectedId() {
        return selectedId;
    }

    function destroy() {
        stage.off('.furnitureSelection');
        transformer.destroy();
        furnitureGroup.destroy();

        items.clear();
        nodes.clear();
    }

    positionFurnitureGroup();

    return {
        addFurniture,
        addFurnitureCentered,
        addFurnitureAtPointer,
        updateRoomDimensions,
        selectFurniture,
        deselectFurniture,
        getSelectedId,
        getData,
        destroy,
    };
}