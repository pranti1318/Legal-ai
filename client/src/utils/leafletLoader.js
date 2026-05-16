// Leaflet utility for dynamically loading Leaflet library

let leafletPromise = null;

export const loadLeaflet = () => {
    if (leafletPromise) {
        return leafletPromise;
    }

    leafletPromise = new Promise(async (resolve, reject) => {
        // Load Leaflet CSS if not already loaded
        if (!document.getElementById('leaflet-css')) {
            const link = document.createElement('link');
            link.id = 'leaflet-css';
            link.rel = 'stylesheet';
            link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
            document.head.appendChild(link);
        }

        // Load Leaflet JS if not already loaded
        if (!window.L) {
            const script = document.createElement('script');
            script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
            script.onload = () => {
                resolve(window.L);
            };
            script.onerror = () => {
                reject(new Error('Failed to load Leaflet'));
            };
            document.head.appendChild(script);
        } else {
            resolve(window.L);
        }
    });

    return leafletPromise;
};

export default loadLeaflet;
