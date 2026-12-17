import * as THREE from "three";

// PERSONALISE THIS LINE: replace YOUR NAME with her name.
const HER_NAME = "Mere Mew Billi";

const mount = document.querySelector("#scene");
const experience = document.querySelector("#experience");
const intro = document.querySelector("#intro");
const dedication = document.querySelector("#dedication");
const progressEl = document.querySelector("#progress");
const loadingEl = document.querySelector("#loading");
document.querySelector("#herName").textContent = HER_NAME;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x46354f, 0.018);

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 5.6, 23);
camera.lookAt(0, 2, -5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
mount.appendChild(renderer.domElement);

// Sky dome: a custom shader blends a warm horizon into a dusky upper sky.
const skyGeo = new THREE.SphereGeometry(100, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { uNight: { value: 0 } },
  vertexShader: `varying vec3 vWorld; void main(){ vec4 p=modelMatrix*vec4(position,1.0); vWorld=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
  fragmentShader: `uniform float uNight; varying vec3 vWorld;
    void main(){
      float h=normalize(vWorld).y;
      vec3 dayTop=vec3(0.24,0.20,0.36), dayMid=vec3(0.73,0.39,0.48), dayLow=vec3(0.98,0.61,0.43);
      vec3 nightTop=vec3(0.025,0.035,0.095), nightMid=vec3(0.10,0.11,0.22), nightLow=vec3(0.28,0.19,0.29);
      float k=smoothstep(-0.12,0.55,h);
      vec3 day=mix(dayLow,mix(dayMid,dayTop,k),smoothstep(-0.2,0.65,h));
      vec3 night=mix(nightLow,mix(nightMid,nightTop,k),smoothstep(-0.2,0.65,h));
      vec3 col=mix(day,night,uNight);
      gl_FragColor=vec4(col,1.0);
    }`
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Lighting
const hemi = new THREE.HemisphereLight(0xffd9d0, 0x26352c, 2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc7a2, 2.8);
sun.position.set(-8, 12, 8); scene.add(sun);
const moonLight = new THREE.DirectionalLight(0xaabfff, 0);
moonLight.position.set(5, 10, -8); scene.add(moonLight);

// Ground and rolling flower meadow
const groundGeo = new THREE.PlaneGeometry(130, 130, 100, 100);
groundGeo.rotateX(-Math.PI / 2);
const pos = groundGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  pos.setY(i, Math.sin(x * .09) * .24 + Math.cos(z * .11) * .19 + Math.sin((x + z) * .045) * .22);
}
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0x304d38, roughness: 1 }));
ground.position.y = -0.35; scene.add(ground);

// Distant hills add depth behind the flowers.
function hill(x, y, z, sx, sy, sz, color) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); scene.add(mesh);
}
hill(-24, 1.1, -25, 22, 5, 8, 0x4b4a4d);
hill(22, 1.4, -28, 24, 6, 9, 0x41424b);
hill(0, .3, -38, 35, 7, 10, 0x39434a);

// Moon
const moon = new THREE.Group(); moon.position.set(10, 12, -24); scene.add(moon);
const moonBall = new THREE.Mesh(new THREE.SphereGeometry(1.45, 48, 48), new THREE.MeshBasicMaterial({ color: 0xffedcf }));
moon.add(moonBall);
const moonGlow = new THREE.Mesh(new THREE.SphereGeometry(2.05, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffe7c4, transparent: true, opacity: .12, side: THREE.BackSide }));
moon.add(moonGlow); moon.visible = false;

// Reusable flower geometry: each flower has a stem, leaves, petals and a warm centre.
const flowerGroup = new THREE.Group(); scene.add(flowerGroup);
const stemGeo = new THREE.CylinderGeometry(.025, .045, 1, 5);
const leafGeo = new THREE.SphereGeometry(1, 8, 6);
const petalGeo = new THREE.SphereGeometry(1, 12, 10);
const centerGeo = new THREE.SphereGeometry(1, 12, 10);
const palette = [0xf2a6c0, 0xf6c2d0, 0xe98ba9, 0xffd2a4, 0xd8a6df, 0xffe0bd, 0xf18e8f];
const flowerData = [];

function makeFlower(x, z, scale, color, seed) {
  const g = new THREE.Group();
  const groundY = Math.sin(x * .09) * .24 + Math.cos(z * .11) * .19 + Math.sin((x + z) * .045) * .22 - .28;
  const height = (0.7 + Math.random() * 1.0) * scale;
  const stem = new THREE.Mesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0x356345, roughness: .9 }));
  stem.position.y = height / 2; stem.scale.y = height; g.add(stem);
  for (let side of [-1, 1]) {
    const leaf = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x467c4e, roughness: .8 }));
    leaf.position.set(side * .19 * scale, height * .42, 0);
    leaf.scale.set(.25 * scale, .07 * scale, .12 * scale);
    leaf.rotation.z = side * -.42; g.add(leaf);
  }
  const bloom = new THREE.Group(); bloom.position.y = height; g.add(bloom);
  const petalMat = new THREE.MeshStandardMaterial({ color, roughness: .48, metalness: .02, emissive: color, emissiveIntensity: .055, side: THREE.DoubleSide });
  const count = 6 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(a) * .24 * scale, 0, Math.sin(a) * .24 * scale);
    petal.scale.set(.18 * scale, .075 * scale, .31 * scale);
    petal.rotation.y = -a;
    bloom.add(petal);
  }
  const centre = new THREE.Mesh(centerGeo, new THREE.MeshStandardMaterial({ color: 0xffd77c, roughness: .45, emissive: 0x8a4c18, emissiveIntensity: .18 }));
  centre.scale.setScalar(.105 * scale); bloom.add(centre);
  g.position.set(x, groundY, z);
  flowerGroup.add(g);
  flowerData.push({ group: g, bloom, baseY: groundY + height, seed, scale, x, z });
}

// Flowers in layered rows: far flowers are small, foreground blooms frame the camera.
for (let row = 0; row < 22; row++) {
  const z = -31 + row * 1.75;
  const depth = row / 21;
  const count = 22 + Math.floor(depth * 12);
  for (let i = 0; i < count; i++) {
    const x = (i / (count - 1) - .5) * (28 + depth * 27) + (Math.random() - .5) * .8;
    const scale = .42 + depth * .95 + Math.random() * .25;
    const color = palette[Math.floor(Math.random() * palette.length)];
    makeFlower(x, z + (Math.random() - .5) * 1.0, scale, color, Math.random() * 10);
  }
}

// Tiny luminous floating fireflies / stars
const particleCount = 420;
const particlePositions = new Float32Array(particleCount * 3);
const particlePhases = [];
for (let i = 0; i < particleCount; i++) {
  particlePositions[i * 3] = (Math.random() - .5) * 58;
  particlePositions[i * 3 + 1] = Math.random() * 17 + .2;
  particlePositions[i * 3 + 2] = -36 + Math.random() * 52;
  particlePhases.push(Math.random() * Math.PI * 2);
}
const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({ color: 0xffe9c0, size: .075, transparent: true, opacity: .8, sizeAttenuation: true }));
scene.add(particles);

// A few drifting foreground petals.
const drifting = [];
const driftGeo = new THREE.SphereGeometry(.12, 8, 6);
for (let i = 0; i < 24; i++) {
  const m = new THREE.Mesh(driftGeo, new THREE.MeshBasicMaterial({ color: palette[i % palette.length], transparent: true, opacity: .78 }));
  m.position.set((Math.random() - .5) * 18, Math.random() * 9 + 1, Math.random() * 10 - 8);
  m.scale.set(1.4, .28, .8); scene.add(m);
  drifting.push({ mesh: m, speed: .25 + Math.random() * .45, phase: Math.random() * 8 });
}

// Starfield hidden until night.
const starPositions = new Float32Array(700 * 3);
for (let i = 0; i < 700; i++) {
  starPositions[i * 3] = (Math.random() - .5) * 95;
  starPositions[i * 3 + 1] = 5 + Math.random() * 35;
  starPositions[i * 3 + 2] = -55 + Math.random() * 24;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff0d6, size: .11, transparent: true, opacity: 0 }));
scene.add(stars);

let started = false, startAt = 0, finished = false;
const clock = new THREE.Clock();
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };

function beginExperience() {
  started = true; finished = false; startAt = clock.elapsedTime;
  intro.classList.remove("active");
  dedication.classList.remove("active");
  experience.classList.remove("finished");
}
document.querySelector("#enterButton").addEventListener("click", beginExperience);
document.querySelector("#replayButton").addEventListener("click", beginExperience);

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  const elapsed = started ? t - startAt : 0;
  const night = started ? smooth(6, 14, elapsed) : 0;
  skyMat.uniforms.uNight.value = night;
  stars.material.opacity = night;
  moon.visible = night > .05;
  moonLight.intensity = night * 1.8;
  hemi.intensity = THREE.MathUtils.lerp(2.0, .72, night);
  sun.intensity = THREE.MathUtils.lerp(2.8, .12, night);
  scene.fog.color.setRGB(
    THREE.MathUtils.lerp(.27, .035, night),
    THREE.MathUtils.lerp(.20, .045, night),
    THREE.MathUtils.lerp(.31, .12, night)
  );

  if (started) {
    const approach = smooth(0, 12, elapsed);
    const reveal = smooth(12, 17, elapsed);
    camera.position.x = Math.sin(t * .13) * .48;
    camera.position.y = THREE.MathUtils.lerp(5.6, 3.1, approach) + Math.sin(t * .35) * .08;
    camera.position.z = THREE.MathUtils.lerp(23, 9.5, approach);
    camera.lookAt(0, THREE.MathUtils.lerp(2, 1.8, approach), -7);
    if (elapsed > 17 && !finished) {
      finished = true;
      dedication.classList.add("active");
      experience.classList.add("finished");
    }
    progressEl.style.width = `${Math.min(100, elapsed / 19 * 100)}%`;
  } else {
    camera.position.x = Math.sin(t * .12) * .22;
    camera.position.y = 5.6 + Math.sin(t * .3) * .06;
    camera.position.z = 23;
    camera.lookAt(0, 2, -5);
  }

  flowerData.forEach((f) => {
    f.bloom.rotation.z = Math.sin(t * .8 + f.seed) * .045;
    f.bloom.rotation.x = Math.cos(t * .6 + f.seed) * .025;
  });
  drifting.forEach((p) => {
    p.mesh.position.y += Math.sin(t + p.phase) * .002;
    p.mesh.position.x += Math.sin(t * .35 + p.phase) * .002;
    p.mesh.rotation.z += .002 * p.speed;
  });
  const p = particleGeo.attributes.position;
  for (let i = 0; i < particleCount; i++) {
    p.array[i * 3 + 1] += Math.sin(t * .8 + particlePhases[i]) * .0015;
  }
  p.needsUpdate = true;
  renderer.render(scene, camera);
}

const resize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(innerWidth, innerHeight);
};
addEventListener("resize", resize);
loadingEl.classList.add("hidden");
animate();
