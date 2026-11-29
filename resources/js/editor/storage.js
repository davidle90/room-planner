const DATABASE_NAME = 'room-planner';
const DATABASE_VERSION = 1;
const STORE_NAME = 'projects';
const CURRENT_PROJECT_ID = 'current';

let databasePromise = null;

function openDatabase() {
    if (!('indexedDB' in window)) {
        return Promise.reject(
            new Error('IndexedDB stöds inte i den här webbläsaren.')
        );
    }

    if (databasePromise) {
        return databasePromise;
    }

    databasePromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(
            DATABASE_NAME,
            DATABASE_VERSION
        );

        request.onupgradeneeded = (event) => {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, {
                    keyPath: 'id',
                });
            }
        };

        request.onsuccess = () => {
            const database = request.result;

            database.onversionchange = () => {
                database.close();
                databasePromise = null;
            };

            resolve(database);
        };

        request.onerror = () => {
            databasePromise = null;
            reject(
                request.error ||
                new Error('Kunde inte öppna den lokala databasen.')
            );
        };

        request.onblocked = () => {
            console.warn(
                'IndexedDB-uppdateringen blockeras av en annan öppen flik.'
            );
        };
    });

    return databasePromise;
}

export async function saveCurrentProject(floorPlan) {
    if (!floorPlan || typeof floorPlan !== 'object') {
        throw new Error('Planritningen innehåller ingen giltig data.');
    }

    const database = await openDatabase();

    const record = {
        id: CURRENT_PROJECT_ID,
        data: structuredClone(floorPlan),
        savedAt: new Date().toISOString(),
    };

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            STORE_NAME,
            'readwrite'
        );

        transaction.objectStore(STORE_NAME).put(record);

        transaction.oncomplete = () => {
            resolve(record);
        };

        transaction.onerror = () => {
            reject(
                transaction.error ||
                new Error('Kunde inte spara planritningen.')
            );
        };

        transaction.onabort = () => {
            reject(
                transaction.error ||
                new Error('Sparningen avbröts.')
            );
        };
    });
}

export async function loadCurrentProject() {
    const database = await openDatabase();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            STORE_NAME,
            'readonly'
        );

        const request = transaction
            .objectStore(STORE_NAME)
            .get(CURRENT_PROJECT_ID);

        let result = null;

        request.onsuccess = () => {
            result = request.result ?? null;
        };

        request.onerror = () => {
            reject(
                request.error ||
                new Error('Kunde inte läsa den sparade planritningen.')
            );
        };

        transaction.oncomplete = () => {
            resolve(result);
        };

        transaction.onerror = () => {
            reject(
                transaction.error ||
                new Error('Kunde inte läsa från den lokala databasen.')
            );
        };

        transaction.onabort = () => {
            reject(
                transaction.error ||
                new Error('Läsningen avbröts.')
            );
        };
    });
}