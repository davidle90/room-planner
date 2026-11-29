const DEFAULT_MAX_HISTORY = 50;

function cloneState(state) {
    return structuredClone(state);
}

export function createHistory(options = {}) {
    const maxHistory = Math.max(
        1,
        Number(options.maxHistory ?? DEFAULT_MAX_HISTORY)
    );

    const undoStack = [];
    const redoStack = [];

    function record(previousState) {
        undoStack.push(cloneState(previousState));

        if (undoStack.length > maxHistory) {
            undoStack.shift();
        }

        redoStack.length = 0;
    }

    function undo(currentState) {
        if (undoStack.length === 0) {
            return null;
        }

        redoStack.push(cloneState(currentState));

        return cloneState(undoStack.pop());
    }

    function redo(currentState) {
        if (redoStack.length === 0) {
            return null;
        }

        undoStack.push(cloneState(currentState));

        return cloneState(redoStack.pop());
    }

    function canUndo() {
        return undoStack.length > 0;
    }

    function canRedo() {
        return redoStack.length > 0;
    }

    function clear() {
        undoStack.length = 0;
        redoStack.length = 0;
    }

    function getState() {
        return {
            undoCount: undoStack.length,
            redoCount: redoStack.length,
        };
    }

    return {
        record,
        undo,
        redo,
        canUndo,
        canRedo,
        clear,
        getState,
    };
}