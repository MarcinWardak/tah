// === KML LOADER DLA LEAFLET - WERSJA AUTOMATYCZNA ===

let kmlLayers = [];  // Przechowuje wszystkie załadowane warstwy KML

/**
 * Wczytaj plik KML z URL
 * @param {string} kmlUrl - URL do pliku KML
 * @param {string} name - Nazwa warstwy (opcja)
 */
async function loadKmlFile(kmlUrl, name = 'KML Layer') {
    console.log(`📥 Ładowanie KML z: ${kmlUrl}`);
    try {
        const response = await fetch(kmlUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const kmlText = await response.text();
        parseAndDisplayKml(kmlText, name, kmlUrl);
    } catch (error) {
        console.error('❌ Błąd wczytywania KML:', error.message);
        showStatus('error', `Błąd wczytywania KML: ${error.message}`);
    }
}

/**
 * Parsuj zawartość KML i wyświetl na mapie
 * @param {string} kmlText - Zawartość KML
 * @param {string} name - Nazwa warstwy
 * @param {string} source - Źródło URL lub tekst
 */
function parseAndDisplayKml(kmlText, name = 'KML Layer', source = 'upload') {
    console.log(`🔄 Parsowanie KML: ${name}`);
    try {
        const parser = new DOMParser();
        const kmlDoc = parser.parseFromString(kmlText, 'text/xml');

        // Sprawdź na błędy parsowania
        if (kmlDoc.getElementsByTagName('parsererror').length > 0) {
            throw new Error('Błąd parsowania KML: Nieprawidłowy format XML');
        }

        const placemarks = kmlDoc.getElementsByTagName('Placemark');
        console.log(`📍 Znaleziono ${placemarks.length} placemarków w KML`);

        let featuresCount = 0;

        // Iteruj przez każdy placemark
        for (let i = 0; i < placemarks.length; i++) {
            const placemark = placemarks[i];
            const pmName = placemark.getElementsByTagName('name')[0]?.textContent || `Placemark ${i + 1}`;
            const pmDescription = placemark.getElementsByTagName('description')[0]?.textContent || '';

            console.log(`  ➜ Przetwarzam: ${pmName}`);

            // ✅ Obsłuż WSZYSTKIE Polygony (nie tylko pierwszy!)
            const polygons = placemark.getElementsByTagName('Polygon');
            for (let p = 0; p < polygons.length; p++) {
                featuresCount += drawPolygon(polygons[p], pmName, pmDescription);
            }

            // Obsłuż Points
            const points = placemark.getElementsByTagName('Point');
            for (let p = 0; p < points.length; p++) {
                featuresCount += drawPoint(points[p], pmName, pmDescription);
            }

            // Obsłuż LineStrings
            const lineStrings = placemark.getElementsByTagName('LineString');
            for (let l = 0; l < lineStrings.length; l++) {
                featuresCount += drawLineString(lineStrings[l], pmName, pmDescription);
            }
        }

        console.log(`✅ Wyświetlono ${featuresCount} elementów KML na mapie`);
        showStatus('success', `Załadowano: ${name} (${featuresCount} elementów)`);
    } catch (error) {
        console.error('❌ Błąd parsowania KML:', error);
        showStatus('error', `Błąd parsowania KML: ${error.message}`);
    }
}

/**
 * Rysuj polygon z KML
 * ✅ LINIA CIĄGŁA (dashArray usunięty)
 */
function drawPolygon(polygonElement, name, description) {
    try {
        const coordinates = polygonElement
            .getElementsByTagName('LinearRing')[0]
            ?.getElementsByTagName('coordinates')[0]
            ?.textContent;

        if (!coordinates) {
            console.warn(`⚠️ Brak współrzędnych dla poligonu: ${name}`);
            return 0;
        }

        const latLngs = parseCoordinates(coordinates);
        if (latLngs.length === 0) {
            console.warn(`⚠️ Nie udało się sparsować współrzędnych dla: ${name}`);
            return 0;
        }

        // Rysuj polygon - LINIA CIĄGŁA (bez dashArray)
        const polygon = L.polygon(latLngs, {
            color: '#667eea',
            fillColor: '#667eea',
            fillOpacity: 0.2,
            weight: 2
        }).addTo(map);

        // Popup z informacjami
        let popupContent = `<div style="font-size:13px"><strong style="font-size:14px">${name}</strong><br>`;
        if (description) {
            popupContent += `${description}<br>`;
        }
        popupContent += `<small>Typ: Polygon</small><br>`;
        popupContent += `<small>Punkty: ${latLngs.length}</small></div>`;

        polygon.bindPopup(popupContent);
        kmlLayers.push(polygon);

        console.log(`  ✓ Polygon: ${name} (${latLngs.length} pkt)`);
        return 1;
    } catch (error) {
        console.warn(`⚠️ Błąd rysowania polygonu (${name}):`, error.message);
        return 0;
    }
}

/**
 * Rysuj punkt z KML
 */
function drawPoint(pointElement, name, description) {
    try {
        const coordinates = pointElement
            .getElementsByTagName('coordinates')[0]
            ?.textContent;

        if (!coordinates) return 0;

        const points = parseCoordinates(coordinates);
        if (points.length === 0) return 0;

        const [lat, lng] = points[0];

        // Rysuj marker
        const marker = L.circleMarker([lat, lng], {
            radius: 6,
            fillColor: '#f59e0b',
            color: '#b45309',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8
        }).addTo(map);

        let popupContent = `<div style="font-size:13px"><strong style="font-size:14px">${name}</strong><br>`;
        if (description) {
            popupContent += `${description}<br>`;
        }
        popupContent += `<small>Typ: Point</small><br>`;
        popupContent += `<small>Współrzędne: ${lat.toFixed(5)}, ${lng.toFixed(5)}</small></div>`;

        marker.bindPopup(popupContent);
        kmlLayers.push(marker);

        console.log(`  ✓ Punkt: ${name}`);
        return 1;
    } catch (error) {
        console.warn(`⚠️ Błąd rysowania punktu (${name}):`, error.message);
        return 0;
    }
}

/**
 * Rysuj linię z KML
 * ✅ LINIA CIĄGŁA (dashArray usunięty)
 */
function drawLineString(lineStringElement, name, description) {
    try {
        const coordinates = lineStringElement
            .getElementsByTagName('coordinates')[0]
            ?.textContent;

        if (!coordinates) return 0;

        const latLngs = parseCoordinates(coordinates);
        if (latLngs.length === 0) return 0;

        // Rysuj polyline - LINIA CIĄGŁA (bez dashArray)
        const polyline = L.polyline(latLngs, {
            color: '#10b981',
            weight: 3,
            opacity: 0.8
        }).addTo(map);

        let popupContent = `<div style="font-size:13px"><strong style="font-size:14px">${name}</strong><br>`;
        if (description) {
            popupContent += `${description}<br>`;
        }
        popupContent += `<small>Typ: LineString</small><br>`;
        popupContent += `<small>Segmenty: ${latLngs.length}</small></div>`;

        polyline.bindPopup(popupContent);
        kmlLayers.push(polyline);

        console.log(`  ✓ Linia: ${name} (${latLngs.length} pkt)`);
        return 1;
    } catch (error) {
        console.warn(`⚠️ Błąd rysowania linii (${name}):`, error.message);
        return 0;
    }
}

/**
 * Parsuj współrzędne - obsługa SPACJI i NEWLINES
 * Format KML: lon,lat,alt (może być rozdzielone spacjami lub newlines)
 * Zwraca: Array [[lat, lng], [lat, lng], ...]
 */
function parseCoordinates(coordString) {
    if (!coordString) return [];

    return coordString
        .trim()
        .split(/[\s\n]+/)  // Spacje LUB newlines
        .filter(line => line && line.trim().length > 0)
        .map(coord => {
            try {
                const parts = coord.trim().split(',');
                if (parts.length < 2) return null;

                const lng = parseFloat(parts[0]);
                const lat = parseFloat(parts[1]);

                // Walidacja
                if (isNaN(lat) || isNaN(lng)) return null;
                if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

                return [lat, lng];
            } catch (e) {
                return null;
            }
        })
        .filter(point => point !== null);
}

/**
 * Wyczyść wszystkie warstwy KML
 */
function clearKmlLayers() {
    console.log(`🧹 Czyszczenie ${kmlLayers.length} warstw KML`);
    kmlLayers.forEach(layer => {
        try {
            map.removeLayer(layer);
        } catch (e) {
            console.warn('⚠️ Nie udało się usunąć warstwy:', e);
        }
    });
    kmlLayers = [];
    console.log('✅ Warstwy KML wyczyszczone');
    showStatus('success', 'Wyczyszczono warstwy KML');
}

/**
 * ✅ AUTOMATYCZNE ŁADOWANIE KML Z FIREBASE
 * Funkcja wywoływana gdy mapa jest gotowa
 */
function loadKmlFromFirebase() {
    console.log('📥 Automatyczne ładowanie KML z Firebase...');
    
    // URL do pliku KML w Firebase Storage
    const kmlUrl = 'https://drive.google.com/uc?id=1M56l-Gr9hQ_FE4-qJcHpiY_PkFf7tCwc&export=download';
    
    loadKmlFile(kmlUrl, 'Strefy Traficar');
}

// ============================================
// EKSPORTUJ DO GLOBAL SCOPE
// ============================================
window.loadKmlFromFirebase = loadKmlFromFirebase;
window.loadKmlFile = loadKmlFile;
window.parseAndDisplayKml = parseAndDisplayKml;
window.kmlLayers = kmlLayers;

console.log('✅ KML Loader załadowany - automatyczne ładowanie włączone');
