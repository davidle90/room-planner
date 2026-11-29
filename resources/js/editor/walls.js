import Konva from 'konva';
import { cmToCanvasUnits } from './units';

function pointAtDistance(start, end, distanceCm) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);

    if (length === 0) {
        throw new Error('A wall cannot have zero length.');
    }

    const ratio = distanceCm / length;

    return {
        x: start.x + dx * ratio,
        y: start.y + dy * ratio,
    };
}

function drawWallSegment(group, wall, fromCm, toCm) {
    if (toCm <= fromCm) return;

    const start = pointAtDistance(wall.start, wall.end, fromCm);
    const end = pointAtDistance(wall.start, wall.end, toCm);

    group.add(new Konva.Line({
        points: [
            cmToCanvasUnits(start.x),
            cmToCanvasUnits(start.y),
            cmToCanvasUnits(end.x),
            cmToCanvasUnits(end.y),
        ],
        stroke: '#334155',
        strokeWidth: cmToCanvasUnits(wall.thickness),
        lineCap: 'butt',
        listening: false,
    }));
}

function drawDoor(group, wall, door) {
    const hingeDistance = door.offsetCm + door.widthCm;
    const hinge = pointAtDistance(wall.start, wall.end, hingeDistance);

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);

    // Perpendicular direction points toward the inside of the room
    // for the default south-wall door.
    const inward = { x: -dy / length, y: dx / length };

    const leafEnd = {
        x: hinge.x + inward.x * door.widthCm,
        y: hinge.y + inward.y * door.widthCm,
    };

    group.add(new Konva.Line({
        points: [
            cmToCanvasUnits(hinge.x),
            cmToCanvasUnits(hinge.y),
            cmToCanvasUnits(leafEnd.x),
            cmToCanvasUnits(leafEnd.y),
        ],
        stroke: '#2563eb',
        strokeWidth: 2,
        listening: false,
    }));

    // A simple visual swing indicator.
    const start = pointAtDistance(wall.start, wall.end, door.offsetCm);

    group.add(new Konva.Line({
        points: [
            cmToCanvasUnits(start.x),
            cmToCanvasUnits(start.y),
            cmToCanvasUnits(hinge.x),
            cmToCanvasUnits(hinge.y),
        ],
        stroke: '#2563eb',
        strokeWidth: 1,
        dash: [4, 4],
        listening: false,
    }));
}

function drawWindow(group, wall, windowData) {
    const start = pointAtDistance(wall.start, wall.end, windowData.offsetCm);
    const end = pointAtDistance(
        wall.start,
        wall.end,
        windowData.offsetCm + windowData.widthCm
    );

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);

    const normal = { x: dy / length, y: -dx / length };
    const gap = cmToCanvasUnits(3);

    const x1 = cmToCanvasUnits(start.x);
    const y1 = cmToCanvasUnits(start.y);
    const x2 = cmToCanvasUnits(end.x);
    const y2 = cmToCanvasUnits(end.y);

    const nx = normal.x * gap;
    const ny = normal.y * gap;

    group.add(new Konva.Line({
        points: [x1 + nx, y1 + ny, x2 + nx, y2 + ny],
        stroke: '#0284c7',
        strokeWidth: 2,
        listening: false,
    }));

    group.add(new Konva.Line({
        points: [x1 - nx, y1 - ny, x2 - nx, y2 - ny],
        stroke: '#0284c7',
        strokeWidth: 2,
        listening: false,
    }));
}

export function renderWalls(group, walls, doors, windows) {
    const openings = [
        ...doors.map(item => ({ ...item, kind: 'door' })),
        ...windows.map(item => ({ ...item, kind: 'window' })),
    ];

    for (const wall of walls) {
        const wallLength = Math.hypot(
            wall.end.x - wall.start.x,
            wall.end.y - wall.start.y
        );

        const wallOpenings = openings
            .filter(item => item.wallId === wall.id)
            .sort((a, b) => a.offsetCm - b.offsetCm);

                let previousEnd = 0;

        for (const opening of wallOpenings) {
            const openingEnd = opening.offsetCm + opening.widthCm;

            if (
                !Number.isFinite(opening.offsetCm) ||
                !Number.isFinite(opening.widthCm) ||
                opening.offsetCm < 0 ||
                opening.widthCm <= 0 ||
                openingEnd > wallLength
            ) {
                throw new Error(
                    `Invalid opening position on wall ${wall.id}.`
                );
            }

            if (opening.offsetCm < previousEnd) {
                throw new Error(
                    `Openings overlap on wall ${wall.id}.`
                );
            }

            previousEnd = openingEnd;
        }

        let cursor = 0;

        for (const opening of wallOpenings) {
            const openingStart = opening.offsetCm;
            const openingEnd = opening.offsetCm + opening.widthCm;

            drawWallSegment(group, wall, cursor, openingStart);
            cursor = openingEnd;
        }

        drawWallSegment(group, wall, cursor, wallLength);
    }

    for (const door of doors) {
        const wall = walls.find(item => item.id === door.wallId);
        if (wall) drawDoor(group, wall, door);
    }

    for (const windowData of windows) {
        const wall = walls.find(item => item.id === windowData.wallId);
        if (wall) drawWindow(group, wall, windowData);
    }
}
