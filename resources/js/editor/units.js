export const CM_TO_CANVAS_UNITS = 1.5;

/**
 * Convert centimetres to Konva canvas units.
 */
export function cmToCanvasUnits(cm) {
    return cm * CM_TO_CANVAS_UNITS;
}

/**
 * Convert Konva canvas units back to centimetres.
 */
export function canvasUnitsToCm(units) {
    return units / CM_TO_CANVAS_UNITS;
}
