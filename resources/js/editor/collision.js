const EPSILON = 0.000001;

export function getFurniturePolygon(item) {
    const centerX = item.xCm + item.widthCm / 2;
    const centerY = item.yCm + item.heightCm / 2;

    const radians = (item.rotation || 0) * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);

    const halfWidth = item.widthCm / 2;
    const halfHeight = item.heightCm / 2;

    const corners = [
        { x: -halfWidth, y: -halfHeight },
        { x: halfWidth, y: -halfHeight },
        { x: halfWidth, y: halfHeight },
        { x: -halfWidth, y: halfHeight },
    ];

    return corners.map((point) => ({
        x: centerX + point.x * cos - point.y * sin,
        y: centerY + point.x * sin + point.y * cos,
    }));
}

function getAxis(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);

    if (length < EPSILON) {
        return null;
    }

    return {
        x: -dy / length,
        y: dx / length,
    };
}

function projectPolygon(polygon, axis) {
    const values = polygon.map(
        (point) => point.x * axis.x + point.y * axis.y
    );

    return {
        min: Math.min(...values),
        max: Math.max(...values),
    };
}

export function polygonsIntersect(polygonA, polygonB) {
    for (const polygon of [polygonA, polygonB]) {
        for (let i = 0; i < polygon.length; i++) {
            const axis = getAxis(
                polygon[i],
                polygon[(i + 1) % polygon.length]
            );

            if (!axis) {
                continue;
            }

            const a = projectPolygon(polygonA, axis);
            const b = projectPolygon(polygonB, axis);

            const overlap =
                Math.min(a.max, b.max) - Math.max(a.min, b.min);

            // Touching edges are allowed; actual overlap is not.
            if (overlap <= EPSILON) {
                return false;
            }
        }
    }

    return true;
}

function distanceBetweenPoints(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function distancePointToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared < EPSILON) {
        return distanceBetweenPoints(point, start);
    }

    const projection = (
        (point.x - start.x) * dx +
        (point.y - start.y) * dy
    ) / lengthSquared;

    const t = Math.max(0, Math.min(1, projection));

    const closest = {
        x: start.x + t * dx,
        y: start.y + t * dy,
    };

    return distanceBetweenPoints(point, closest);
}

function orientation(a, b, c) {
    return (
        (b.x - a.x) * (c.y - a.y) -
        (b.y - a.y) * (c.x - a.x)
    );
}

function pointOnSegment(point, start, end) {
    return (
        Math.abs(orientation(start, end, point)) <= EPSILON &&
        point.x >= Math.min(start.x, end.x) - EPSILON &&
        point.x <= Math.max(start.x, end.x) + EPSILON &&
        point.y >= Math.min(start.y, end.y) - EPSILON &&
        point.y <= Math.max(start.y, end.y) + EPSILON
    );
}

function segmentsIntersect(a, b, c, d) {
    const o1 = orientation(a, b, c);
    const o2 = orientation(a, b, d);
    const o3 = orientation(c, d, a);
    const o4 = orientation(c, d, b);

    const crosses =
        ((o1 > EPSILON && o2 < -EPSILON) ||
            (o1 < -EPSILON && o2 > EPSILON)) &&
        ((o3 > EPSILON && o4 < -EPSILON) ||
            (o3 < -EPSILON && o4 > EPSILON));

    if (crosses) {
        return true;
    }

    return (
        pointOnSegment(c, a, b) ||
        pointOnSegment(d, a, b) ||
        pointOnSegment(a, c, d) ||
        pointOnSegment(b, c, d)
    );
}

export function getPolygonDistance(polygonA, polygonB) {
    if (polygonsIntersect(polygonA, polygonB)) {
        return 0;
    }

    let minimumDistance = Infinity;

    for (let i = 0; i < polygonA.length; i++) {
        const a1 = polygonA[i];
        const a2 = polygonA[(i + 1) % polygonA.length];

        for (let j = 0; j < polygonB.length; j++) {
            const b1 = polygonB[j];
            const b2 = polygonB[(j + 1) % polygonB.length];

            if (segmentsIntersect(a1, a2, b1, b2)) {
                return 0;
            }

            minimumDistance = Math.min(
                minimumDistance,
                distancePointToSegment(a1, b1, b2),
                distancePointToSegment(a2, b1, b2),
                distancePointToSegment(b1, a1, a2),
                distancePointToSegment(b2, a1, a2)
            );
        }
    }

    return minimumDistance;
}

export function isFurnitureInsideRoom(item, roomWidthCm, roomHeightCm) {
    return getFurniturePolygon(item).every((point) => (
        point.x >= -EPSILON &&
        point.y >= -EPSILON &&
        point.x <= roomWidthCm + EPSILON &&
        point.y <= roomHeightCm + EPSILON
    ));
}

export function validateFurnitureLayout(
    furniture,
    room,
    { clearanceCm = 0 } = {}
) {
    const result = {
        valid: true,
        violations: [],
        collisions: [],
        clearanceWarnings: [],
    };

    const polygons = new Map();

    for (const item of furniture) {
        const polygon = getFurniturePolygon(item);
        polygons.set(item.id, polygon);

        if (!isFurnitureInsideRoom(item, room.width, room.height)) {
            result.violations.push({
                type: 'room-boundary',
                itemId: item.id,
            });
        }
    }

    for (let i = 0; i < furniture.length; i++) {
        for (let j = i + 1; j < furniture.length; j++) {
            const itemA = furniture[i];
            const itemB = furniture[j];

            const polygonA = polygons.get(itemA.id);
            const polygonB = polygons.get(itemB.id);

            if (polygonsIntersect(polygonA, polygonB)) {
                result.collisions.push({
                    itemA: itemA.id,
                    itemB: itemB.id,
                });

                continue;
            }

            if (clearanceCm > 0) {
                const distanceCm = getPolygonDistance(
                    polygonA,
                    polygonB
                );

                if (distanceCm < clearanceCm - EPSILON) {
                    result.clearanceWarnings.push({
                        itemA: itemA.id,
                        itemB: itemB.id,
                        distanceCm,
                        requiredClearanceCm: clearanceCm,
                    });
                }
            }
        }
    }

    result.valid =
        result.violations.length === 0 &&
        result.collisions.length === 0;

    return result;
}