import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// --- 1. Scene & Setup ---
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 0, 300); 

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.getElementById('app').appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('css2d-container').appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 120;
controls.maxDistance = 600;
controls.enablePan = false;

// --- 2. Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const blueDirectional = new THREE.DirectionalLight(0x4488ff, 1.5);
blueDirectional.position.set(100, 100, 100);
scene.add(blueDirectional);

const cyanDirectional = new THREE.DirectionalLight(0x00f3ff, 0.8);
cyanDirectional.position.set(-100, -100, -100);
scene.add(cyanDirectional);

// --- 3. Starry Background ---
const starsGeometry = new THREE.BufferGeometry();
const starsCount = 3000;
const posArray = new Float32Array(starsCount * 3);
for(let i = 0; i < starsCount * 3; i++) {
    posArray[i] = (Math.random() - 0.5) * 2000; 
}
starsGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
const starsMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 1.0, transparent: true, opacity: 0.8 });
const starsMesh = new THREE.Points(starsGeometry, starsMaterial);
scene.add(starsMesh);

// --- 4. Custom Earth & GeoJSON Parsing ---
const GLOBE_RADIUS = 100;
const earthGroup = new THREE.Group();
scene.add(earthGroup);

const textureLoader = new THREE.TextureLoader();
const earthTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg'); 

const earthGeometry = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
const earthMaterial = new THREE.MeshStandardMaterial({ 
    map: earthTexture,
    roughness: 0.6,
    metalness: 0.1
});
const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
earthGroup.add(earthMesh);

// Math Helpers
function latLonToVector3(lat, lon, radius) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);

    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const z = (radius * Math.sin(phi) * Math.sin(theta));
    const y = (radius * Math.cos(phi));
    return new THREE.Vector3(x, y, z);
}

function vector3ToLatLon(vec3) {
    const radius = vec3.length();
    const lat = Math.asin(vec3.y / radius) * (180 / Math.PI);
    const lon = Math.atan2(vec3.z, -vec3.x) * (180 / Math.PI) - 180;
    
    let normLon = lon % 360;
    if (normLon < -180) normLon += 360;
    if (normLon > 180) normLon -= 360;
    
    return { lat, lon: normLon };
}

function pointInPolygon(point, vs) {
    let x = point[0], y = point[1];
    let inside = false;
    for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
        let xi = vs[i][0], yi = vs[i][1];
        let xj = vs[j][0], yj = vs[j][1];
        
        let intersect = ((yi > y) != (yj > y))
            && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

let geojsonFeatures = [];

fetch('https://unpkg.com/three-globe/datasets/ne_110m_admin_0_countries.geojson')
    .then(res => res.json())
    .then(data => {
        geojsonFeatures = data.features;
        const lineMaterial = new THREE.LineBasicMaterial({ color: 0x00f3ff, transparent: true, opacity: 0.4 });
        
        geojsonFeatures.forEach(feature => {
            if (feature.geometry.type === 'Polygon') {
                drawPolygon(feature.geometry.coordinates[0], lineMaterial);
            } else if (feature.geometry.type === 'MultiPolygon') {
                feature.geometry.coordinates.forEach(poly => drawPolygon(poly[0], lineMaterial));
            }
        });
    });

function drawPolygon(coords, material) {
    const points = [];
    coords.forEach(coord => {
        points.push(latLonToVector3(coord[1], coord[0], GLOBE_RADIUS * 1.001));
    });
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.LineLoop(geometry, material);
    earthGroup.add(line);
}

// --- 5. Seven Wonders Holographic Markers ---
const wonders = [
    { name: "Great Wall of China", lat: 40.4319, lon: 116.5704 },
    { name: "Petra", lat: 30.3285, lon: 35.4444 },
    { name: "Christ the Redeemer", lat: -22.9519, lon: -43.2105 },
    { name: "Machu Picchu", lat: -13.1631, lon: -72.5450 },
    { name: "Chichen Itza", lat: 20.6843, lon: -88.5678 },
    { name: "Colosseum", lat: 41.8902, lon: 12.4922 },
    { name: "Taj Mahal", lat: 27.1751, lon: 78.0421 }
];

const holographicMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    wireframe: true,
    transparent: true,
    opacity: 0.8,
});

const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0x00f3ff,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
});

wonders.forEach(wonder => {
    const position = latLonToVector3(wonder.lat, wonder.lon, GLOBE_RADIUS);
    
    const markerGroup = new THREE.Group();
    markerGroup.position.copy(position);
    markerGroup.lookAt(new THREE.Vector3(0,0,0));
    
    const markerGeo = new THREE.ConeGeometry(2, 5, 4);
    const markerMesh = new THREE.Mesh(markerGeo, holographicMaterial);
    markerMesh.rotation.x = -Math.PI / 2;
    markerGroup.add(markerMesh);
    
    const beamGeo = new THREE.CylinderGeometry(0.2, 1, 20, 8);
    const beamMesh = new THREE.Mesh(beamGeo, beamMaterial);
    beamMesh.rotation.x = -Math.PI / 2;
    beamMesh.position.z = -10;
    markerGroup.add(beamMesh);
    
    earthGroup.add(markerGroup); 
    
    const labelDiv = document.createElement('div');
    labelDiv.className = 'wonder-label';
    labelDiv.textContent = wonder.name;
    const cssLabel = new CSS2DObject(labelDiv);
    cssLabel.position.copy(position).multiplyScalar(1.05);
    earthGroup.add(cssLabel);
});

// --- 6. Raycaster & Interactivity ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

const infoCard = document.getElementById('info-card');
const infoCountry = document.getElementById('info-country');
const infoCapital = document.getElementById('info-capital');
const infoArea = document.getElementById('info-area');

function formatNumber(num) {
    return num ? parseInt(num).toLocaleString() : 'N/A';
}

window.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    
    const intersects = raycaster.intersectObject(earthMesh);
    
    if (intersects.length > 0) {
        const localPoint = earthMesh.worldToLocal(intersects[0].point.clone());
        const { lat, lon } = vector3ToLatLon(localPoint);
        
        let foundFeature = null;
        for (let feature of geojsonFeatures) {
            if (feature.geometry.type === 'Polygon') {
                if (pointInPolygon([lon, lat], feature.geometry.coordinates[0])) {
                    foundFeature = feature; break;
                }
            } else if (feature.geometry.type === 'MultiPolygon') {
                for (let poly of feature.geometry.coordinates) {
                    if (pointInPolygon([lon, lat], poly[0])) {
                        foundFeature = feature; break;
                    }
                }
                if (foundFeature) break;
            }
        }
        
        if (foundFeature) {
            const props = foundFeature.properties;
            const name = props.ADMIN || props.NAME || "Unknown";
            const capital = props.CAPITAL || (props.ISO_A3 ? `ISO: ${props.ISO_A3}` : "N/A");
            const areaOrPop = props.AREA ? formatNumber(props.AREA) + ' sq km' : (props.POP_EST ? formatNumber(props.POP_EST) + ' (Pop)' : 'N/A');

            infoCountry.textContent = name;
            infoCapital.textContent = capital;
            infoArea.textContent = areaOrPop;
            
            infoCard.classList.remove('hidden');
        } else {
            infoCard.classList.add('hidden');
        }
    } else {
        infoCard.classList.add('hidden');
    }
});

// --- 7. Animation Loop ---
function animate() {
    requestAnimationFrame(animate);
    
    earthGroup.rotation.y += 0.0005; // Auto-rotate
    starsMesh.rotation.y += 0.0002;
    
    controls.update(); 
    
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
}

// Handle Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
