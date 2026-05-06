import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'lil-gui';

// --- Simple Perlin Noise ---
class Noise {
    constructor() {
        this.p = new Uint8Array(512);
        const v = new Uint8Array(256);
        for (let i = 0; i < 256; i++) v[i] = i;
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [v[i], v[j]] = [v[j], v[i]];
        }
        for (let i = 0; i < 512; i++) this.p[i] = v[i & 255];
    }
    fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    lerp(t, a, b) { return a + t * (b - a); }
    grad(hash, x, y, z) {
        const h = hash & 15;
        const u = h < 8 ? x : y;
        const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }
    noise(x, y, z) {
        const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
        x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
        const u = this.fade(x), v = this.fade(y), w = this.fade(z);
        const A = this.p[X] + Y, AA = this.p[A] + Z, AB = this.p[A + 1] + Z;
        const B = this.p[X + 1] + Y, BA = this.p[B] + Z, BB = this.p[B + 1] + Z;
        return this.lerp(w, this.lerp(v, this.lerp(u, this.grad(this.p[AA], x, y, z), this.grad(this.p[BA], x - 1, y, z)),
            this.lerp(u, this.grad(this.p[AB], x, y - 1, z), this.grad(this.p[BB], x - 1, y - 1, z))),
            this.lerp(v, this.lerp(u, this.grad(this.p[AA + 1], x, y, z - 1), this.grad(this.p[BA + 1], x - 1, y, z - 1)),
                this.lerp(u, this.grad(this.p[AB + 1], x, y - 1, z - 1), this.grad(this.p[BB + 1], x - 1, y - 1, z - 1))));
    }
}

const perlin = new Noise();

const container = document.getElementById('container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05050a);

// --- Camera Setup ---
const aspect = window.innerWidth / window.innerHeight;
const d = 35; // Ortho frustum size
const perspCamera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
perspCamera.position.set(30, 25, 40);

const orthoCamera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 1000);
orthoCamera.position.set(30, 25, 40);

let activeCamera = perspCamera;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const controls = new OrbitControls(activeCamera, renderer.domElement);
controls.enableDamping = true;

// --- Presets Data ---
const backgrounds = {
    '[Dark] Midnight': ['#050515', '#1a1a2e'],
    '[Dark] Deep Space': ['#000000', '#111122'],
    '[Dark] Obsidian': ['#0a0a0a', '#1a1a1a'],
    '[Dark] Charcoal': ['#111111', '#222222'],
    '[Light] Cloud': ['#f0f0f5', '#d9d9e3'],
    '[Light] Snow': ['#ffffff', '#f0f0f0'],
    '[Light] Mist': ['#e0e0e6', '#c7c7d1']
};

const schemes = {
    'Original': ['#0011ff', '#aa00ff', '#ff0066', '#ff4400', '#ffcc00'],
    'Vibrant': ['#0033ff', '#ff00ff', '#ff3300'],
    'Sunset': ['#4e54c8', '#ff7300', '#fdbb2d'],
    'Ocean Duo': ['#000033', '#00ffff'], // Deep navy to electric cyan
    'Fire Duo': ['#1a0505', '#fff333'],  // Near-black to neon yellow
    'Grey Duo': ['#0a0a1a', '#ffffff'],  // Midnight to pure white
    'Rainbow': ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff'], // Pastel/Soft Rainbow
    'Cyber Spectrum': ['#000000', '#ff00ff', '#00ffff', '#ffffff'],
    'Aurora': ['#2c3e50', '#4ca1af', '#c9ffbf']
};

// --- Config & GUI ---
const config = {
    mode: 'textured',
    cameraType: 'perspective',
    speed: 0.06,
    elevation: 4.5,
    frequency: 0.03,
    count: 100,
    spacing: 0.5,
    background: '[Dark] Midnight',
    scheme: 'Original',
    setOriginalMatch: function () {
        this.mode = 'textured';
        this.cameraType = 'perspective';
        this.speed = 0.04;
        this.elevation = 6.0;
        this.frequency = 0.01;
        this.background = '[Dark] Midnight';
        this.scheme = 'Original';
        activeCamera.position.set(20, 5, 24); // User's preferred 'Perfect Match' angle
        controls.target.set(0, 0, 0);
        updateVisibility();
        updateBackground(this.background);
        updateCamera();
        gui.controllersRecursive().forEach(c => c.updateDisplay());
    },
    logCameraState: () => {
        const pos = activeCamera.position;
        const tar = controls.target;
        console.log(`Camera Position: x: ${pos.x.toFixed(2)}, y: ${pos.y.toFixed(2)}, z: ${pos.z.toFixed(2)}`);
        console.log(`Controls Target: x: ${tar.x.toFixed(2)}, y: ${tar.y.toFixed(2)}, z: ${tar.z.toFixed(2)}`);
        alert(`Logged to console!\nPos: ${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}`);
    }

};

const gui = new GUI();
gui.add(config, 'mode', ['textured', 'lattice', 'nodes', 'retro']).onChange(updateVisibility);
gui.add(config, 'cameraType', ['perspective', 'orthographic']).onChange(updateCamera);
gui.add(config, 'speed', 0, 2);
gui.add(config, 'elevation', 0, 15);
gui.add(config, 'frequency', 0.01, 0.2);

const folder = gui.addFolder('Presets');
folder.add(config, 'background', Object.keys(backgrounds)).onChange(updateBackground);
folder.add(config, 'scheme', Object.keys(schemes));
folder.add(config, 'setOriginalMatch').name('✨ Perfect Match');
folder.add(config, 'logCameraState').name('📸 Log Camera State');

function updateCamera() {
    // Sync position between cameras for seamless transition
    const oldCam = activeCamera;
    activeCamera = config.cameraType === 'perspective' ? perspCamera : orthoCamera;
    activeCamera.position.copy(oldCam.position);
    activeCamera.rotation.copy(oldCam.rotation);

    controls.object = activeCamera;
    controls.update();
}

function updateBackground(name) {
    const colors = backgrounds[name];
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, colors[0]); // Top
    gradient.addColorStop(1, colors[1]); // Bottom
    context.fillStyle = gradient;
    context.fillRect(0, 0, 2, 512);

    const texture = new THREE.CanvasTexture(canvas);
    scene.background = texture;
}

// Initial Background
updateBackground(config.background);

// --- Objects ---
const totalSize = config.count * config.spacing;

// 1. Nodes (InstancedMesh)
const nodeGeom = new THREE.SphereGeometry(0.1, 8, 8);
const nodeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 });
const iMesh = new THREE.InstancedMesh(nodeGeom, nodeMat, config.count * config.count);
scene.add(iMesh);

// 2. Retro Sprites (Points)
const spriteGeom = new THREE.BufferGeometry();
const spritePositions = new Float32Array(config.count * config.count * 3);
const spriteColors = new Float32Array(config.count * config.count * 3);
spriteGeom.setAttribute('position', new THREE.BufferAttribute(spritePositions, 3));
spriteGeom.setAttribute('color', new THREE.BufferAttribute(spriteColors, 3));

const spriteMat = new THREE.PointsMaterial({
    size: 0.25,
    vertexColors: true,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.8
});
const retroPoints = new THREE.Points(spriteGeom, spriteMat);
scene.add(retroPoints);

// 3. Surface & Lattice
const planeGeom = new THREE.PlaneGeometry(totalSize, totalSize, config.count - 1, config.count - 1);
planeGeom.rotateX(-Math.PI / 2);

const surfaceMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.2,
    side: THREE.DoubleSide
});
const surface = new THREE.Mesh(planeGeom, surfaceMat);
scene.add(surface);

const latticeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    wireframe: true,
    transparent: true,
    opacity: 0.4
});
const lattice = new THREE.Mesh(planeGeom, latticeMat);
scene.add(lattice);

function updateVisibility() {
    iMesh.visible = config.mode === 'nodes';
    surface.visible = config.mode === 'textured';
    retroPoints.visible = config.mode === 'retro';
    lattice.visible = config.mode === 'lattice' || config.mode === 'textured';

    if (config.mode === 'textured') {
        lattice.material.opacity = 0.12;
    } else {
        lattice.material.opacity = 0.8;
    }
}
updateVisibility();

// --- Coloring Logic ---
function getColor(h) {
    const ramp = schemes[config.scheme];
    const t = Math.max(0, Math.min(1, (h / config.elevation + 1) / 2));
    const n = ramp.length - 1;
    const i = Math.min(Math.floor(t * n), n - 1);
    const fraction = (t * n) - i;
    const c1 = new THREE.Color(ramp[i]);
    const c2 = new THREE.Color(ramp[i + 1]);
    return c1.lerp(c2, fraction);
}

function getWaveHeight(x, z, time) {
    const f = config.frequency;
    const t = time * config.speed;
    let h = perlin.noise(x * f, z * f, t) * 1.0;
    h += perlin.noise(x * f * 2.2, z * f * 2.2, t * 1.3) * 0.4;
    h += perlin.noise(x * f * 4.5, z * f * 4.5, t * 1.6) * 0.15;
    return h * config.elevation;
}

const dummy = new THREE.Object3D();

function update(time) {
    const positions = planeGeom.attributes.position.array;
    const spritePosAttr = spriteGeom.attributes.position.array;
    const spriteColAttr = spriteGeom.attributes.color.array;
    const planeColors = [];

    let i = 0;
    for (let x = 0; x < config.count; x++) {
        for (let z = 0; z < config.count; z++) {
            const h = getWaveHeight(x, z, time);
            const posX = (x - config.count / 2) * config.spacing;
            const posZ = (z - config.count / 2) * config.spacing;
            const c = getColor(h);

            if (config.mode === 'nodes') {
                dummy.position.set(posX, h, posZ);
                dummy.updateMatrix();
                iMesh.setMatrixAt(i, dummy.matrix);
                iMesh.setColorAt(i, c);
            } else if (config.mode === 'retro') {
                const i3 = i * 3;
                spritePosAttr[i3] = posX;
                spritePosAttr[i3 + 1] = h;
                spritePosAttr[i3 + 2] = posZ;
                spriteColAttr[i3] = c.r;
                spriteColAttr[i3 + 1] = c.g;
                spriteColAttr[i3 + 2] = c.b;
            }

            const idx = (x * config.count + z) * 3;
            positions[idx + 1] = h;
            planeColors.push(c.r, c.g, c.b);
            i++;
        }
    }

    planeGeom.attributes.position.needsUpdate = true;
    planeGeom.setAttribute('color', new THREE.Float32BufferAttribute(planeColors, 3));

    if (iMesh.instanceMatrix) iMesh.instanceMatrix.needsUpdate = true;
    if (iMesh.instanceColor) iMesh.instanceColor.needsUpdate = true;

    if (config.mode === 'retro') {
        spriteGeom.attributes.position.needsUpdate = true;
        spriteGeom.attributes.color.needsUpdate = true;
    }
}

// Lighting
const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(20, 40, 20);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x404040, 2));

window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;

    perspCamera.aspect = aspect;
    perspCamera.updateProjectionMatrix();

    orthoCamera.left = -d * aspect;
    orthoCamera.right = d * aspect;
    orthoCamera.top = d;
    orthoCamera.bottom = -d;
    orthoCamera.updateProjectionMatrix();

    renderer.setSize(w, h);
});

function animate() {
    requestAnimationFrame(animate);
    const time = Date.now() * 0.001;
    update(time);
    controls.update();
    renderer.render(scene, activeCamera);
}

animate();