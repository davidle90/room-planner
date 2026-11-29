import Konva from 'konva';
import { cmToCanvasUnits } from './units';
import { renderWalls } from './walls';

function createDefaultWalls(width, height, thickness) {
    return [
        {
            id: 'wall-north',
            start: { x: 0, y: 0 },
            end: { x: width, y: 0 },
            thickness,
        },
        {
            id: 'wall-east',
            start: { x: width, y: 0 },
            end: { x: width, y: height },
            thickness,
        },
        {
            id: 'wall-south',
            start: { x: width, y: height },
            end: { x: 0, y: height },
            thickness,
        },
        {
            id: 'wall-west',
            start: { x: 0, y: height },
            end: { x: 0, y: 0 },
            thickness,
        },
    ];
}

export function createRoom(layer, widthCm, heightCm) {
    const roomGroup = new Konva.Group({ listening: false });
    layer.add(roomGroup);

    let roomData = {
        id: 'room-1',
        width: widthCm,
        height: heightCm,
    };

    let wallThicknessCm = 10;

    function buildModel() {
        const walls = createDefaultWalls(
            roomData.width,
            roomData.height,
            wallThicknessCm
        );

        const doors = [];
        const windows = [];

        // Only draw the default openings when the relevant wall
        // is long enough to contain them with a margin.
        if (roomData.width >= 120) {
            doors.push({
                id: 'door-1',
                wallId: 'wall-south',
                offsetCm: 30,
                widthCm: 80,
                type: 'hinged',
            });
        }

        if (roomData.height >= 140) {
            windows.push({
                id: 'window-1',
                wallId: 'wall-east',
                offsetCm: 20,
                widthCm: Math.min(100, roomData.height - 40),
            });
        }

        return {
            version: 1,
            unit: 'cm',
            room: { ...roomData },
            walls,
            doors,
            windows,
            furniture: [],
        };
    }

    function updateDimensions(newWidthCm, newHeightCm) {
        if (
            !Number.isInteger(newWidthCm) ||
            !Number.isInteger(newHeightCm) ||
            newWidthCm < 50 ||
            newWidthCm > 2000 ||
            newHeightCm < 50 ||
            newHeightCm > 2000
        ) {
            throw new Error('Room dimensions must be whole numbers between 50 and 2000 cm.');
        }

        roomData.width = newWidthCm;
        roomData.height = newHeightCm;

        render();
    }

    function updateWallThickness(thicknessCm) {
        if (
            !Number.isInteger(thicknessCm) ||
            thicknessCm < 5 ||
            thicknessCm > 50
        ) {
            throw new Error('Wall thickness must be between 5 and 50 cm.');
        }

        wallThicknessCm = thicknessCm;
        render();
    }

    function render() {
        const width = cmToCanvasUnits(roomData.width);
        const height = cmToCanvasUnits(roomData.height);
        const model = buildModel();

        roomGroup.destroyChildren();
        roomGroup.position({ x: -width / 2, y: -height / 2 });

        // Interior floor surface.
        roomGroup.add(new Konva.Rect({
            x: 0,
            y: 0,
            width,
            height,
            fill: '#ffffff',
            listening: false,
        }));

        renderWalls(
            roomGroup,
            model.walls,
            model.doors,
            model.windows
        );

        // Width measurement.
        roomGroup.add(new Konva.Line({
            points: [0, -17, width, -17],
            stroke: '#64748b',
            strokeWidth: 1,
            listening: false,
        }));

        roomGroup.add(new Konva.Text({
            x: 0,
            y: -43,
            width,
            text: `Bredd: ${roomData.width} cm`,
            fontSize: 15,
            fontFamily: 'Arial',
            fill: '#334155',
            align: 'center',
            listening: false,
        }));

        // Height measurement.
        roomGroup.add(new Konva.Line({
            points: [width + 17, 0, width + 17, height],
            stroke: '#64748b',
            strokeWidth: 1,
            listening: false,
        }));

        roomGroup.add(new Konva.Text({
            x: width + 25,
            y: height / 2 - 10,
            text: `Höjd: ${roomData.height} cm`,
            fontSize: 15,
            fontFamily: 'Arial',
            fill: '#334155',
            listening: false,
        }));
    }

    function getData() {
        return buildModel();
    }

    updateDimensions(widthCm, heightCm);

    return {
        group: roomGroup,
        updateDimensions,
        updateWallThickness,
        getData,
    };
}
