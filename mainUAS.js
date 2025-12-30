import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
/* ========================= RENDERER ========================= */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; //TONE MAPPING
renderer.toneMappingExposure = 1.1;
renderer.physicallyCorrectLights = true;

document.body.appendChild(renderer.domElement);
window.addEventListener('click', () => {
    if (bgm && !bgm.isPlaying) {
        bgm.play();
    }
}, { once: true });

/* ========================= SCENE ========================= */
const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();

new RGBELoader().load('hdr/stadium.hdr', (hdr) => {
    const envMap = pmrem.fromEquirectangular(hdr).texture;
    scene.environment = envMap;
    scene.background = envMap; // opsional tapi bagus
    envReady = true;
    hdr.dispose();
    pmrem.dispose();
});

window.addEventListener("keydown", (e) => {
    switch (e.key.toLowerCase()) {
        case "w": keys.w = true; break;
        case "a": keys.a = true; break;
        case "s": keys.s = true; break;
        case "d": keys.d = true; break;
    }
});

window.addEventListener("keyup", (e) => {
    switch (e.key.toLowerCase()) {
        case "w": keys.w = false; break;
        case "a": keys.a = false; break;
        case "s": keys.s = false; break;
        case "d": keys.d = false; break;
    }
});

function updateKeyboardMovement(dt) {
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(direction, camera.up).normalize();

    if (keys.w) camera.position.addScaledVector(direction, moveSpeed * dt);
    if (keys.s) camera.position.addScaledVector(direction, -moveSpeed * dt);
    if (keys.a) camera.position.addScaledVector(right, -moveSpeed * dt);
    if (keys.d) camera.position.addScaledVector(right, moveSpeed * dt);

    // Supaya orbit target ikut pindah
    controls.target.add(camera.position.clone().sub(controls.object.position));
}


/* ========================= CAMERA ========================= */
const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.set (50, 250, -250);
camera.lookAt(0, 0, 0);

/* ========================= AUDIO LISTENER ========================= */
const listener = new THREE.AudioListener();
camera.add(listener);

/* ========================= CONTROLS ========================= */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

controls.enabled = true;


/* ========================= LIGHTING ========================= */
const victoryLight = new THREE.SpotLight(
    0xffffff,
    1,
    1500,
    Math.PI / 8,
    0.6,
    1
);

victoryLight.power = 0;
victoryLight.castShadow = false;

scene.add(victoryLight);
scene.add(victoryLight.target);

// shadow kualitas
victoryLight.shadow.mapSize.set(1024, 1024);

// Ambient → sangat lembut
const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambientLight);

// Hemisphere → warna arena
const hemiLight = new THREE.HemisphereLight(
    0xbbbbbb,  // langit
    0x333333,  // lantai
    0.45
);
scene.add(hemiLight);

// Directional → lampu utama (spot arena)
const mainLight = new THREE.DirectionalLight(0xffffff, 2.6);
mainLight.position.set(120, 220, -120);
mainLight.castShadow = true;

// Shadow quality
mainLight.shadow.mapSize.width = 2048;
mainLight.shadow.mapSize.height = 2048;
mainLight.shadow.camera.near = 10;
mainLight.shadow.camera.far = 500;
mainLight.shadow.camera.left = -200;
mainLight.shadow.camera.right = 200;
mainLight.shadow.camera.top = 200;
mainLight.shadow.camera.bottom = -200;

scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
fillLight.position.set(-120, 100, 120);
scene.add(fillLight);


// Rim light (biar karakter “keluar” dari background)
const rimLight = new THREE.DirectionalLight(0xffffff, 0.4);
rimLight.position.set(-150, 100, 150);
scene.add(rimLight);

/* ========================= LOADERS ========================= */
const fbxLoader = new FBXLoader();
const textureLoader = new THREE.TextureLoader();


/* ========================= GLOBAL ========================= */
const CINEMATIC_DELAY = 8; // detik
let cinematicDelayTime = 0;
let cinematicDelayDone = false;

let envReady = false;
let arenaReady = false;
let bossClapPlayed = false;

let camMode = "boss_intro";
let camTime = 0;

const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();

let cinematicActive = true;

let jin, mixer;
let environment;

const actions = {};    // semua animasi disimpan di sini
let activeAction;      // animasi yang sedang dimainkan

let king, mixerKing;

const actionsKing = {};
let activeActionKing;

let boss, mixerBoss;
const actionsBoss = {};
let activeActionBoss;

let jinReady, kingReady, bossReady, battleStarted = false;

let moveJin = false; //gerakin posisi jin sebelum kingtepar
let jinTargetZ = 0;
let victoryMode = false;

let sfxFight, sfxClap, sfxHm, sfxBell, sfxKO, sfxPunch, sfxKick, sfxGrunt, sfxFall, sfxJinTalk, sfxKingTalk, bgm; // sound effects

const keys = {
    w: false,
    a: false,
    s: false,
    d: false
};

const moveSpeed = 200; // kecepatan gerak kamera

// ========================= COLLISION GLOBAL =========================
let jinBB = new THREE.Box3();
let kingBB = new THREE.Box3();

let jinHelper, kingHelper; // debug (optional)
function fadeInVictoryLight() {
    const targetPower = 80000;
    let power = 0;

    const fade = setInterval(() => {
        power += 4000;
        victoryLight.power = power;

        ambientLight.intensity = THREE.MathUtils.lerp(
            ambientLight.intensity, 0.05, 0.05
        );
        hemiLight.intensity = THREE.MathUtils.lerp(
            hemiLight.intensity, 0.05, 0.05
        );
        mainLight.intensity = THREE.MathUtils.lerp(
            mainLight.intensity, 0.3, 0.05
        );

        if (power >= targetPower) {
            victoryLight.power = targetPower;
            clearInterval(fade);
        }
    }, 30);
}


function boostExposure() {
    renderer.toneMappingExposure = 1.5;
}

function resetExposure() {
    renderer.toneMappingExposure = 1.1;
}

/* ========================= AUDIO ========================= */
const audioLoader = new THREE.AudioLoader();

bgm = new THREE.Audio(listener);
audioLoader.load('audio/bgm_battle.mp3', (buffer) => {
    bgm.setBuffer(buffer);
    bgm.setLoop(true);
    bgm.setVolume(0.2);
});

// SFX Punch
sfxPunch = new THREE.Audio(listener);
audioLoader.load('audio/punch2.mp3', (buffer) => {
    sfxPunch.setBuffer(buffer);
    sfxPunch.setVolume(0.8);
});
sfxKick = new THREE.Audio(listener);
audioLoader.load('audio/kick.mp3', (buffer) => {
    sfxKick.setBuffer(buffer);
    sfxKick.setVolume(0.8);
});
function playSFX(audio) {
    if (!audio || !audio.buffer) return;
    if (audio.isPlaying) audio.stop();
    audio.play();
}
sfxJinTalk = new THREE.Audio(listener);
audioLoader.load('audio/jin_talk.mp3', (buffer) => {
    sfxJinTalk.setBuffer(buffer);
    sfxJinTalk.setVolume(0.8);
});
sfxKingTalk = new THREE.Audio(listener);
audioLoader.load('audio/king_talk.mp3', (buffer) => {
    sfxKingTalk.setBuffer(buffer);
    sfxKingTalk.setVolume(0.5);
});
sfxFall = new THREE.Audio(listener);
audioLoader.load('audio/jin_fall.mp3', (buffer) => {
    sfxFall.setBuffer(buffer);
    sfxFall.setVolume(0.8);
});
sfxGrunt = new THREE.Audio(listener);
audioLoader.load('audio/jin_grunt.mp3', (buffer) => {
    sfxGrunt.setBuffer(buffer);
    sfxGrunt.setVolume(0.8);
});
sfxBell = new THREE.Audio(listener);
audioLoader.load('audio/boxing_bell.mp3', (buffer) => {
    sfxBell.setBuffer(buffer);
    sfxBell.setVolume(0.8);
});
sfxFight = new THREE.Audio(listener);
audioLoader.load('audio/fight_voice.mp3', (buffer) => {
    sfxFight.setBuffer(buffer);
    sfxFight.setVolume(1);
});
sfxKO = new THREE.Audio(listener);
audioLoader.load('audio/ko_voice.mp3', (buffer) => {
    sfxKO.setBuffer(buffer);
    sfxKO.setVolume(0.5);
});
sfxClap = new THREE.Audio(listener);
audioLoader.load('audio/clapping.mp3', (buffer) => {
    sfxClap.setBuffer(buffer);
    sfxClap.setVolume(1);
});
sfxHm = new THREE.Audio(listener);
audioLoader.load('audio/hm_voice.mp3', (buffer) => {
    sfxHm.setBuffer(buffer);
    sfxHm.setVolume(2);
});
function playSFXForDuration(audio, durationMs) {
    if (!audio || !audio.buffer) return;

    if (audio.isPlaying) audio.stop();
    audio.play();

    setTimeout(() => {
        if (audio.isPlaying) audio.stop();
    }, durationMs);
}

/* ========================= LOAD ENVIRONMENT FBX ========================= */
const gltfLoader = new GLTFLoader();

gltfLoader.load('arena.glb', (gltf) => {
    environment = gltf.scene;

    environment.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.material.side = THREE.DoubleSide;
        
        if (obj.material && obj.material.isMeshStandardMaterial) {
        obj.material.metalness = 0.2;
        obj.material.roughness = 0.4;
    }
    });
    

    environment.scale.set(0.8, 0.8, 0.8);
    environment.position.set(0, -169.5, 0);

    scene.add(environment);
    arenaReady = true;
}, undefined, (error) => {
    console.error('Error loading GLB:', error);
});
const glassMat = new THREE.MeshStandardMaterial({
    color: 0x88ccff,
    transparent: true,
    opacity: 0.3,
    roughness: 0.1,
    metalness: 0
});

// TORCH
let torch;
const torchPositions = [
    [-290, 200, 160], // paling kiri boss
    [-270, 200, -150], // posisi fix
    [570, 200, 160],
    [550, 200, -150],
];

const torchGlowUpdaters = [];


function addTorchLight(torch) {

    const fireLight = new THREE.PointLight(0xffaa55);

    // 🔑 KUNCI UTAMA (physicallyCorrectLights)
    fireLight.power = 120000;   // JANGAN KECIL
    fireLight.distance = 450;
    fireLight.decay = 2;

    fireLight.castShadow = true;

    // posisi lampu di ujung api (karena torch di-scale 8x)
    fireLight.position.set(0, 120, 20);

    torch.add(fireLight);

    // 🔥 FLICKER API (PAKAI POWER, BUKAN INTENSITY)
    const basePower = 120000;

    setInterval(() => {
        fireLight.power = basePower + Math.random() * 30000;
    }, 80);

    // 🧪 DEBUG (hapus kalau sudah OK)
    scene.add(new THREE.PointLightHelper(fireLight, 15));
}

function addTorchGlow(torch) {

    const glowMat = new THREE.SpriteMaterial({
        color: 0xffaa55,
        transparent: true,
        opacity: 0.85,
        depthWrite: false, // penting biar ga ketutup
        blending: THREE.AdditiveBlending
    });

    const glow = new THREE.Sprite(glowMat);

    // ukuran glow (sesuai scale torch = 8)
    glow.scale.set(60, 60, 1);

    // posisi di ujung api (LOCAL ke torch)
    glow.position.set(0, 130, 30);

    torch.add(glow);

    // optional: animasi halus
    let t = 0;
    return () => {
        t += 0.05;
        glow.material.opacity = 0.7 + Math.sin(t) * 0.15;
        const s = 60 + Math.sin(t) * 6;
        glow.scale.set(s, s, 1);
    };
}

let updateGlow; // simpan updater

let torchTemplate;

gltfLoader.load('torch.glb', (gltf) => {
    torchTemplate = gltf.scene;

    torchTemplate.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
    });

    // skala cukup sekali di template
    torchTemplate.scale.set(8, 8, 8);

    torchPositions.forEach((p) => {
        const torch = torchTemplate.clone(true);

        torch.position.set(p[0], p[1], p[2]);
        torch.rotation.y = Math.PI / 2;

        scene.add(torch);

        // 🔥 lampu api
        addTorchLight(torch);

        // ✨ glow api
        const glowUpdater = addTorchGlow(torch);
        torchGlowUpdaters.push(glowUpdater);
    });
});

// ANGEL STATUE
let angel_statue;
gltfLoader.load('angel_statue.glb', (gltf) => {
    angel_statue = gltf.scene;

    angel_statue.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    // ukuran 
    angel_statue.scale.set(80, 80, 80);

    // posisi
    angel_statue.position.set(200, 185, -400);
    // hadap ke arena
    angel_statue.lookAt(0, 185, 0);

    scene.add(angel_statue);

    console.log("Angel statue loaded", angel_statue);
});

// ANGEL BABY

// GRIFFIN
// boss.position.set(-330, 125, -35)
let griffin;
let griffinLeft;

gltfLoader.load('griffin.glb', (gltf) => {
    griffin = gltf.scene;

    griffin.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    // ukuran griffin
    griffin.scale.set(10, 10, 10);

    // posisi
    griffin.position.set(-260, 125, 300);
    griffin.rotation.y = Math.PI / 2;
    scene.add(griffin);

    // ===== GRIFFIN KIRI (CLONE) =====
    griffinLeft = griffin.clone(true);
    griffinLeft.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
        }
    });

    griffinLeft.position.set(380, 125, 330); // sisi kiri arena
    griffinLeft.rotation.y = -Math.PI / 2;   // hadap ke tengah
    scene.add(griffinLeft);

    console.log("2 Griffin loaded", griffin);
});


// GRIM REAPER
let grim_reaper;
gltfLoader.load('grim_reaper.glb', (gltf) => {
    grim_reaper = gltf.scene;

    grim_reaper.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    // ukuran 
    grim_reaper.scale.set(40, 40, 40);

    // posisi
    grim_reaper.position.set(170, 5, -260);
    grim_reaper.rotation.y = Math.PI / 2;
    scene.add(grim_reaper);

    console.log("Grim reaper loaded", grim_reaper);
});

// SKELETON
let skeleton;
gltfLoader.load('skeleton.glb', (gltf) => {
    skeleton = gltf.scene;

    skeleton.traverse((obj) => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    // ukuran 
    skeleton.scale.set(0.5, 0.5, 0.5);

    // posisi
    skeleton.position.set(-100, 125, -400);
    skeleton.lookAt(0, 125, 0);
    skeleton.rotation.y += Math.PI;
    scene.add(skeleton);

    console.log("Skeleton loaded", skeleton);
});


/* =========================
   LOAD CHARACTER FBX
========================= */
fbxLoader.load("jin_kazama5.fbx", (fbx) => {
    jin = fbx;
    jin.traverse((obj) => {
        if (!obj.isMesh) return;

        obj.castShadow = true;
        obj.receiveShadow = true;
        // Jangan ganti material
        // Jangan force skinning
        if (obj.material) {
            obj.material.needsUpdate = true;
        }
        if (obj.material && obj.material.isMeshStandardMaterial) {
        obj.material.metalness = 0.2;
        obj.material.roughness = 0.4;
    }
    });
    jin.scale.set(0.5, 0.5, 0.5);
    jin.position.set(70, -2.5, -95);
    jin.rotation.y = Math.PI + 9.6;
    scene.add(jin);
    scene.add(victoryLight.target);
    victoryLight.target.position.copy(jin.position);


    mixer = new THREE.AnimationMixer(jin);

    // Load animasi idle, mainkan setelah load selesai
    loadAnimation('idle', 'jin_berdiri.fbx', () => {
    playAnimation('idle');
    jinReady = true;
    tryStartBattle();
});

    // Load animasi ready, tidak langsung dimainkan
    loadAnimation('ready', 'jin_siap.fbx');
    loadAnimation('bow', 'jin_bow.fbx');
    loadAnimation('kick', 'jin_kick1.fbx');
    loadAnimation('kick2', 'jin_kick2.fbx');
    loadAnimation('crossPunch', 'jinCrossPunch.fbx');
    loadAnimation('punchCombo', 'jinPunchCombo.fbx');
    loadAnimation('bodyhit', 'jin_bodyhit');
    loadAnimation('stumble','jin_stumble.fbx');
    loadAnimation('fall','jin_fall.fbx');
    loadAnimation('inpain','jin_kesakitan.fbx');
    loadAnimation('rise','jin_rise.fbx');
    loadAnimation('crounch','jin_crounch.fbx');
    loadAnimation('ready', 'jin_siap.fbx');
    loadAnimation('uppercut','jin_uppercut.fbx');

    loadAnimation('talk','jin_talk.fbx');
    loadAnimation('quadpunch', 'jin_quadpunch.fbx');
    loadAnimation('hook','jin_hook.fbx');
    loadAnimation('ready', 'jin_siap.fbx');
    loadAnimation('elbowpunch','jin_elbowpunch.fbx');
    loadAnimation('ready', 'jin_siap.fbx');
    loadAnimation('victory','jin_victory.fbx');
});

function loadAnimation(name, file, onLoaded) {
    fbxLoader.load(file, (fbx) => {
        const clip = fbx.animations[0];
        const action = mixer.clipAction(clip);
        action.loop = THREE.LoopRepeat;
        action.clampWhenFinished = false;
        actions[name] = action;

        // jika belum ada animasi aktif, mainkan ini
        if (!activeAction) {
            activeAction = action;
            action.play();
        }
        // panggil callback kalau ada
        if (onLoaded) onLoaded();
    });
}
/* ========================= LOAD KING FBX ========================= */
fbxLoader.load("kingjab.fbx", (fbx) => {
    king = fbx;
    king.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material && obj.material.isMeshStandardMaterial) {
        obj.material.metalness = 0.2;
        obj.material.roughness = 0.4;
    }
    });
    king.scale.set(0.5, 0.5, 0.5);
    king.position.set(80, 6.8, -6);
    king.rotation.y = Math.PI;

    scene.add(king);
    mixerKing = new THREE.AnimationMixer(king);

    loadKingAnimation('kingidle', 'king_idle.fbx', () => {
    playKingAnimation('kingidle');
    kingReady = true;
    tryStartBattle();
    });

    loadKingAnimation('kingready','king_siap.fbx');
    loadKingAnimation('kingbow','king_bow.fbx');
    loadKingAnimation('kingduck','king_duck.fbx');
    loadKingAnimation('kingbodyhit','king_bodyhit.fbx');
    loadKingAnimation('kingheadhit','king_headhit.fbx');
    loadKingAnimation('kinghook','king_hook.fbx');
    loadKingAnimation('kingpride','king_pride.fbx');
    loadKingAnimation('kingready','king_siap.fbx');
    loadKingAnimation('kingGotuppercut','king_gotUppercut.fbx')
     loadKingAnimation('kingstomachhit','king_stomachhit.fbx')
     loadKingAnimation('kingkidneyhit','king_kidneyhit.fbx')
     loadKingAnimation('kingsidehit','king_sidehit.fbx')
     loadKingAnimation('kingmediumhit','king_mediumhittohead.fbx')
     loadKingAnimation('kingknocked','king_knockedout.fbx')
     loadKingAnimation('kingtalk','king_talk.fbx')
     loadKingAnimation('kingtepar','king_tepar.fbx')
     
});
function loadKingAnimation(name, file, onLoaded) {
    fbxLoader.load(file, (fbx) => {
        const clip = fbx.animations[0];
        const action = mixerKing.clipAction(clip);
        action.loop = THREE.LoopRepeat;
        action.clampWhenFinished = false;
        actionsKing[name] = action;

        // jika belum ada animasi aktif, mainkan ini
        if (!activeActionKing) {
            activeActionKing = action;
            action.play();
        }
        // panggil callback kalau ada
        if (onLoaded) onLoaded();
    });
}
/* ========================= LOAD KING FBX ========================= */
fbxLoader.load("boss.fbx", (fbx) => {
    boss = fbx;
    boss.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = true;
        obj.receiveShadow = true;
    });
    boss.scale.set(0.5, 0.5, 0.5);
    boss.position.set(-330, 125, -35);
    boss.rotation.y = Math.PI/2;
    scene.add(boss);
    mixerBoss = new THREE.AnimationMixer(boss);

    loadBossAnimation('bossidle', 'boss_idle.fbx', () => {
    playBossAnimation('bossidle');
    bossReady = true;
    tryStartBattle();
    });

    loadBossAnimation('bossready','boss_siap.fbx');
    loadBossAnimation('bossclap','boss_clap.fbx');

});
function loadBossAnimation(name, file, onLoaded) {
    fbxLoader.load(file, (fbx) => {
        const clip = fbx.animations[0];
        const action = mixerBoss.clipAction(clip);
        action.loop = THREE.LoopRepeat;
        action.clampWhenFinished = false;
        actionsBoss[name] = action;

        // jika belum ada animasi aktif, mainkan ini
        if (!activeActionBoss) {
            activeActionBoss = action;
            action.play();
        }
        // panggil callback kalau ada
        if (onLoaded) onLoaded();
    });
}
/* ========================= LOAD FBX ANIMATION ========================= */
function jinberdiri() {
    playAnimation('idle');   // misal 'idle' adalah nama animasi "jin_berdiri.fbx"
}
function jinsiap(){
    playAnimation('ready');
}
function jinbow(){
    playAnimation('bow');
}
function jinnendang() {
    playAnimation('kick');
}
function jinnendang2() {
    playAnimation('kick2');
}
function jinCrossPunch() {
    playAnimation('crossPunch');
}
function jinPunchCombo() {
    playAnimation('punchCombo');
}
function jinBodyHit() {
    playAnimation('bodyhit');
}
function jinStumble(){
    playAnimation('stumble');
}
function jinFall(){
    playAnimation('fall');
}
function jinInpain(){
    playAnimation('inpain');
}
function jinRise(){
    playAnimation('rise');
}
function jinCrounch(){
    playAnimation('crounch');
}
function jinUppercut(){
    playAnimation('uppercut')
}
function jinhook(){
    playAnimation('hook')
}
function jinquadpunch(){
    playAnimation('quadpunch')
}
function jinelbowpunch(){
    playAnimation('elbowpunch')
}
function jinvictory(){
    playAnimation('victory');
    victoryMode = true;   // ⬅️ INI
    fadeInVictoryLight();
    boostExposure();
}

function jintalk(){
    playAnimation('talk')
}
//FUNCTION KING
function kingready(){
    playKingAnimation('kingready');
}
function kingidle(){
    playKingAnimation('kingidle');
}
function kingbow(){
    playKingAnimation('kingbow');
}
function kingduck() {
    playKingAnimation('kingduck');
}
function kingbodyhit() {
    playKingAnimation('kingbodyhit');
}
function kingheadhit() {
    playKingAnimation('kingheadhit');
}
function kinghook() {
    playKingAnimation('kinghook');
}
function kingPride(){
    playKingAnimation('kingpride');
}
function kinggotUppercut(){
    playKingAnimation('kingGotuppercut');
}
function kingstomachhit(){
    playKingAnimation('kingstomachhit');
}
function kingkidneyhit(){
    playKingAnimation('kingkidneyhit');
}
function kingsidehit(){
    playKingAnimation('kingsidehit');
}
function kingmediumhit(){
    playKingAnimation('kingmediumhit');
}
function kingknocked(){
    playKingAnimation('kingknocked');
}
function kingtalk(){
    playKingAnimation('kingtalk');
}
function kingtepar(){
    playKingAnimation('kingtepar');
}
//function boss
function bossidle(){
    playBossAnimation('bossidle');
}
function bossclap(){
    playBossAnimation('bossclap');
}
function tryStartBattle() {
    if (!jinReady || !kingReady) return;
    jinReady = false;
    kingReady = false;
    startBattleSequence();
}
function startBattleSequence() {
    if (bgm && !bgm.isPlaying) {
        bgm.play();
    }

    setTimeout(() => {
    kingtalk();
    jintalk();
        playSFXForDuration(sfxJinTalk, 4000);
        setTimeout(() => {
            playSFXForDuration(sfxKingTalk,1000);
        }, 500);
    }, 9000);

    setTimeout(() => {
        playSFX(sfxBell);
        playSFX(sfxFight);
        jinbow();
        kingbow();
        bossidle();
    }, 13000);//13000
   
    setTimeout(() => {
        jinsiap();
        kingready();
    }, 15000); //15000

    // 14s - Cross punch
    setTimeout(() => {
        jinCrossPunch();
        playSFXForDuration(sfxHm, 1000);
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 500);
    }, 16000); //16000

    setTimeout(() => {
        kingduck();
    }, 16500); //16500

    // 15.5s - Combo
    setTimeout(() => {
        jinPunchCombo();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 180);
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 420);
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 680);
    }, 17500);//17500
    
    setTimeout(() => {
        kingbodyhit();
    }, 18000); //18000

    // 17s - Tendangan
    setTimeout(() => {
        jinnendang();
        setTimeout(() => {
            playSFX(sfxKick);
        }, 100);
    }, 19000); //19000

    setTimeout(() => {
    kingheadhit();
    setTimeout(() => {
        playSFX(sfxPunch);
        }, 400); // impact delay
    }, 19500);

    // 18.5s
    setTimeout(() => {
        jinnendang2();
        setTimeout(() => {
            playSFX(sfxKick);
        }, 600);
    }, 20000); //20000

    setTimeout(() => {
        kingmediumhit();
        
    }, 20500); //20500

    setTimeout(() => {
        jinsiap();
        kingready();
    }, 20800); //20800

    // 22.5s - Jin kena body hit
    setTimeout(() => {
        kinghook();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 600);
    }, 21000); //21000

    setTimeout(() => {
        jinBodyHit();
    }, 21500); //21500

    // 23.5s - King hook
    setTimeout(() => {
        jinStumble();
        
    }, 21800); //21800

    // 24.5s - Jin jatuh
    setTimeout(() => {
        jinFall();
        setTimeout(() => {
            playSFX(sfxFall);
        }, 200);
    }, 22200); //22200

    // 25.5s - King pamer
    setTimeout(() => {
        kingPride();
        playSFXForDuration(sfxKingTalk, 6000);
    }, 22500); //22500

    setTimeout(() => {
        jinInpain();
        playSFX(sfxGrunt);
    }, 23500); //23500

    setTimeout(() => {
       jinRise(); 
    }, 27000); //27000

    // 26.5s - Jin bangkit
    setTimeout(() => {
        jinCrounch(); 
    }, 28500); //28500
   
    // 28.5s - Siap lagi
    setTimeout(() => {
        kingready();
        jinsiap();
    }, 29500); //29500

    // 30s - Uppercut
    setTimeout(() => {
        jinUppercut();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 500);
    }, 31000); //31000

    // 30s - Uppercut
    setTimeout(() => {
        kinggotUppercut();
    }, 31500); //31500

    setTimeout(() => {
        jinhook();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 700);
    }, 32000); //32000

    setTimeout(() => {
        kingstomachhit();
    }, 33000); //33000

    // 30s - Uppercut
    setTimeout(() => {
        jinquadpunch();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 180);
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 420);
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 680);
    }, 34000); //34000

    setTimeout(() => {
        kingkidneyhit();
    }, 34500);//34500

    // 32s - End pose
    setTimeout(() => {
        jinhook();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 700);
    }, 35000); //35000

    // 32s - End pose
    setTimeout(() => {
        kingsidehit();
    }, 36500); //36500

        // 32s - End pose
    setTimeout(() => {
        jinelbowpunch();
        setTimeout(() => {
            playSFX(sfxKick);
        }, 400);
    }, 36000); //36000

    setTimeout(() => {
        kingsidehit();
    }, 36500); //36500

    setTimeout(() => {
        jinhook();
        setTimeout(() => {
            playSFX(sfxPunch);
        }, 700);
    }, 37000); //37000

    setTimeout(() => {
        kingknocked();
        setTimeout(() => {
            playSFX(sfxFall);
        }, 500);
        jinTargetZ = jin.position.z - 30; // maju
        moveJin = true;
    }, 38000); //38000

    setTimeout(() => {
        kingtepar();
        playSFX(sfxBell);
        playSFX(sfxKO);
        jinTargetZ = jin.position.z - 30; // maju
        moveJin = true;
    }, 39000); //39000

    setTimeout(() => {
        bossclap();
        jinvictory();
        playSFX(sfxClap);
        jinTargetZ = jin.position.z - 30; // maju
        moveJin = true;
    }, 40000); //40000
}


function playAnimation(name) {
    const nextAction = actions[name];
    if (!nextAction || nextAction === activeAction) return;
    nextAction.reset().play();
    activeAction.fadeOut(0.3);
    nextAction.fadeIn(0.3);
    activeAction = nextAction;
}
function playKingAnimation(name) {
    const nextAction = actionsKing[name];
    if (!nextAction || nextAction === activeActionKing) return;

    nextAction.reset().play();
    activeActionKing.fadeOut(0.3);
    nextAction.fadeIn(0.3);
    activeActionKing = nextAction;
}
function playBossAnimation(name) {
    const nextAction = actionsBoss[name];
    if (!nextAction || nextAction === activeActionBoss) return;
    nextAction.reset().play();
    activeActionBoss.fadeOut(0.3);
    nextAction.fadeIn(0.3);
    activeActionBoss = nextAction;
}


function updateCinematicCamera(dt) {
    if (!boss || !jin || !king || !arenaReady) return;

    camTime += dt;

    /* =========================
       1️⃣ BOSS INTRO – PAN KIRI ➜ KANAN
    ========================= */
    if (camMode === "boss_intro") {

        if (!bossClapPlayed) {
            bossclap();
            playSFX(sfxClap); // optional
            bossClapPlayed = true;
        }

        const t = Math.min(camTime / 6, 1); // 6 detik
        const smooth = THREE.MathUtils.smoothstep(t, 0, 1);

        // posisi kamera geser kiri ke kanan
        camPos.set(
            THREE.MathUtils.lerp(
                boss.position.x - 70,
                boss.position.x + 120,
                smooth
            ),
            boss.position.y + 65,
            boss.position.z + 150
        );

        camTarget.copy(boss.position).add(new THREE.Vector3(0, 100, 0));

        camera.position.lerp(camPos, 0.08);
        camera.lookAt(camTarget);

        if (t >= 1) {
            camMode = "arena_orbit";
            camTime = 0;
        }
    }

    /* =========================
       2️⃣ MENJAUH & MEMUTARI ARENA
    ========================= */
    else if (camMode === "arena_orbit") {

        const radius = 300;
        const angle = camTime * 0.35;

        camPos.set(
            Math.cos(angle) * radius,
            160,
            Math.sin(angle) * radius
        );

        camTarget.set(0, 40, 0); // tengah arena

        camera.position.lerp(camPos, 0.05);
        camera.lookAt(camTarget);

        if (camTime > 7) {
            camMode = "duel_closeup";
            camTime = 0;
        }
    }

    /* =========================
       3️⃣ CLOSE UP DUEL (BOSS DI BELAKANG)
    ========================= */
    else if (camMode === "duel_closeup") {

        // 🎯 target di tengah Jin & King
        camTarget
            .copy(king.position)
            .lerp(king.position, 0.5);
        camTarget.y += 70;

        // 🎥 posisi kamera diagonal cinematic
        const side = Math.sin(camTime * 0.4) * 120;

        camPos.set(
            camTarget.x + side,
            camTarget.y + 10,
            camTarget.z + 180
        );

        camera.position.lerp(camPos, 0.08);
        camera.lookAt(camTarget);

        // 🎬 ROLL cinematic (AMAN)
        camera.rotateZ(
            Math.sin(camTime * 1.5) * 0.002
        );

        // ⏱️ selesai cinematic
        if (camTime > 37 && cinematicActive) {
            camMode = "duel_outro_zoomout";
            camTime = 0;
        }
    }

    /* =========================
   4️⃣ OUTRO – ZOOM OUT (JIN & KING + BOSS)
========================= */
else if (camMode === "duel_outro_zoomout") {

    const t = Math.min((camTime - 2) / 5, 1); // 5 detik zoom
    const smooth = THREE.MathUtils.smoothstep(t, 0, 1);

    // 🎯 Target = tengah Jin & King
    const duoCenter = new THREE.Vector3()
        .copy(jin.position)
        .lerp(king.position, 0.5);

    // Naikkan target sedikit biar badan masuk frame
    camTarget.copy(duoCenter);
    camTarget.y += 65;

    // 🎥 Kamera menjauh + naik → boss kelihatan
    camPos.set(
        THREE.MathUtils.lerp(duoCenter.x, 0, smooth),
        THREE.MathUtils.lerp(140, 260, smooth),
        THREE.MathUtils.lerp(220, 520, smooth)
    );

    camera.position.lerp(camPos, 0.06);
    camera.lookAt(camTarget);

    // 🎬 Akhiri cinematic
    if (t >= 1) {
        cinematicActive = false;
        controls.enabled = true;
    }
}


}


/* ========================= ANIMATION LOOP ========================= */
let time_prev = 0;
function animate(time) {
    const dt = (time - time_prev) / 1000;
    time_prev = time;
    torchGlowUpdaters.forEach((update) => update());

    
    if (mixer) mixer.update(dt);
    if (mixerKing) mixerKing.update(dt);
    if (mixerBoss) mixerBoss.update(dt);
    if (moveJin) {
        jin.position.z = THREE.MathUtils.lerp(
            jin.position.z,
            jinTargetZ,
            0.1
        );
        if (Math.abs(jin.position.z - jinTargetZ) < 0.1) {
            moveJin = false;
        }
    }
    if (jin && victoryMode) {
    victoryLight.position.lerp(
        new THREE.Vector3(
            jin.position.x,
            jin.position.y + 500,
            jin.position.z + 120
        ),
        0.08
    );
    victoryLight.target.position.copy(jin.position);
}
    if (cinematicActive) {
        updateCinematicCamera(dt);
    }
    // cinematicActive = false;
    // controls.enabled = true;

    updateKeyboardMovement(dt);

    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}
animate();
/* ========================= RESIZE ========================= */
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});