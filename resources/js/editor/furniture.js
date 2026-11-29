import Konva from 'konva';
import { cmToCanvasUnits, canvasUnitsToCm } from './units';
import { FURNITURE_CATALOG } from './furniture-catalog';

export function createFurnitureManager(layer, roomWidthCm, roomHeightCm) {
    const furnitureGroup = new Konva.Group();
    layer.add(furnitureGroup);

    let roomWidth = roomWidthCm;
    let roomHeight = roomHeightCm;
    let nextId = 1;

    const items = new Map();

    function positionGroup() {
        furnitureGroup.position({
            x: -cmToCanvasUnits(roomWidth) / 2,
            y: -cmToCanvasUnits(roomHeight) / 2,
        });
    }

    function clampPosition(x, y, width, height) {
        const maxX = Math.max(0, roomWidth - width);
        const maxY = Math.max(0, roomHeight - height);

        return {
            x: Math.max(0, Math.min(x, maxX)),
            y: Math.max(0, Math.min(y, maxY)),
        };
    }

    function createFurnitureShape(item) {
        const width = cmToCanvasUnits(item.widthCm);
        const height = cmToCanvasUnits(item.heightCm);

        const group = new Konva.Group({
            id: item.id,
            x: cmToCanvasUnits(item.xCm),
            y: cmToCanvasUnits(item.yCm),
            draggable: true,
        });

        group.on('dragmove', () => {
            const position = group.position();

            const clamped = clampPosition(
                canvasUnitsToCm(position.x),
                canvasUnitsToCm(position.y),
                item.widthCm,
                item.heightCm
            );

            group.position({
                x: cmToCanvasUnits(clamped.x),
                y: cmToCanvasUnits(clamped.y),
            });
        });

        group.add(new Konva.Rect({
            x: 0,
            y: 0,
            width,
            height,
            fill: item.color,
            stroke: '#475569',
            strokeWidth: 1.5,
            cornerRadius: 4,
            listening: true,
        }));

        group.add(new Konva.Text({
            x: 3,
            y: Math.max(3, height / 2 - 9),
            width: Math.max(10, width - 6),
            text: item.name,
            fontSize: 13,
            fontFamily: 'Arial',
            fill: '#1e293b',
            align: 'center',
            listening: false,
        }));

        group.on('mouseenter', () => {
            document.body.style.cursor = 'move';
        });

        group.on('mouseleave', () => {
            document.body.style.cursor = 'default';
        });

        group.on('dragend', () => {
            const position = group.position();

            item.xCm = canvasUnitsToCm(position.x);
            item.yCm = canvasUnitsToCm(position.y);

            const clamped = clampPosition(
                item.xCm,
                item.yCm,
                item.widthCm,
                item.heightCm
            );

            item.xCm = clamped.x;
            item.yCm = clamped.y;

            group.position({
                x: cmToCanvasUnits(item.xCm),
                y: cmToCanvasUnits(item.yCm),
            });

            layer.batchDraw();
        });

        furnitureGroup.add(group);
        return group;
    }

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
        createFurnitureShape(item);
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

    function addFurnitureAtCanvasPosition(type, x, y) {
        return addFurniture(
            type,
            canvasUnitsToCm(x),
            canvasUnitsToCm(y)
        );
    }

    function addFurnitureAtPointer(type, event) {
        const stage = furnitureGroup.getStage();

        stage.setPointersPositions(event);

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

        positionGroup();

        for (const [id, item] of items) {
            const position = clampPosition(
                item.xCm,
                item.yCm,
                item.widthCm,
                item.heightCm
            );

            item.xCm = position.x;
            item.yCm = position.y;

            const node = furnitureGroup.findOne(`#${id}`);

            if (node) {
                node.position({
                    x: cmToCanvasUnits(item.xCm),
                    y: cmToCanvasUnits(item.yCm),
                });
            }
        }

        layer.batchDraw();
    }

    function getData() {
        return Array.from(items.values()).map(item => ({ ...item }));
    }

    function destroy() {
        furnitureGroup.destroy();
        items.clear();
    }

    positionGroup();

    return {
        addFurniture,
        addFurnitureCentered,
        addFurnitureAtCanvasPosition,
        addFurnitureAtPointer,
        updateRoomDimensions,
        getData,
        destroy,
    };
}