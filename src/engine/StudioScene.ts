import * as THREE from 'three';

/**
 * Procedurally bakes a crisp Studio Softbox PMREM Environment Map.
 * Gives Matte PVC gentle ambient wrap, Jelly glossy softbox catchlights,
 * and Liquid Chrome sharp studio reflection bands with zero external HDR files.
 */
export function createStudioEnvMap(
  renderer: THREE.WebGLRenderer,
  variant: 'cream' | 'cyber' | 'starlight' = 'cream',
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const bgColors = {
    cream: 0xf7eef8,
    cyber: 0x2a143f,
    starlight: 0x101730,
  };
  envScene.background = new THREE.Color(bgColors[variant]);

  const panelColors = {
    cream: { top: 0xffffff, left: 0xffe4d8, right: 0xe3d7ff, front: 0xfff8f0, floor: 0xf0e4f5 },
    cyber: { top: 0xffd1ec, left: 0xff5d8f, right: 0x72efdd, front: 0xf8d7ff, floor: 0x3b1854 },
    starlight: { top: 0xdbeafe, left: 0x93c5fd, right: 0xc084fc, front: 0xf0f9ff, floor: 0x1e1b4b },
  }[variant];

  // Overhead primary softbox
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({ color: panelColors.top, side: THREE.DoubleSide }),
  );
  topBox.position.set(0, 8, 0);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Left warm peach / pink strip light
  const leftBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: panelColors.left, side: THREE.DoubleSide }),
  );
  leftBox.position.set(-9, 2.5, 1);
  leftBox.rotation.y = Math.PI / 2;
  envScene.add(leftBox);

  // Right cool lavender / cyan strip light
  const rightBox = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 8),
    new THREE.MeshBasicMaterial({ color: panelColors.right, side: THREE.DoubleSide }),
  );
  rightBox.position.set(9, 2.5, -1);
  rightBox.rotation.y = -Math.PI / 2;
  envScene.add(rightBox);

  // Front soft fill ring/panel for glossy toy eyes & chrome front highlight
  const frontBox = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshBasicMaterial({ color: panelColors.front, side: THREE.DoubleSide }),
  );
  frontBox.position.set(0, 4, 10);
  frontBox.rotation.y = Math.PI;
  envScene.add(frontBox);

  // Crisp narrow studio rim strips for electroplated chrome reflections
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const rim1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 9), rimMat);
  rim1.position.set(-5.5, 4, -7.5);
  rim1.lookAt(0, 0, 0);
  envScene.add(rim1);

  const rim2 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 9), rimMat);
  rim2.position.set(5.5, 4, -7.5);
  rim2.lookAt(0, 0, 0);
  envScene.add(rim2);

  // Floor bounce
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: panelColors.floor, side: THREE.DoubleSide }),
  );
  floor.position.set(0, -6, 0);
  floor.rotation.x = -Math.PI / 2;
  envScene.add(floor);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

export class StudioScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly envMap: THREE.Texture;

  private container: HTMLElement;
  private baseCamPos = new THREE.Vector3(0, 9.2, 10.6);
  private baseCamLook = new THREE.Vector3(0, 0.4, 0.5);
  private introProgress = 1; // < 1 plays smooth 0.85s FTUE intro camera push-out from front box
  private trauma = 0;
  private shakeClock = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#F5ECF6');
    this.scene.fog = new THREE.Fog('#EFE7F5', 20, 40);

    this.envMap = createStudioEnvMap(this.renderer, 'cream');
    this.scene.environment = this.envMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 80);

    this.setupLightsAndBackdrop();
    this.handleResize();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private setupLightsAndBackdrop(): void {
    // Warm soft studio hemisphere light
    const hemi = new THREE.HemisphereLight('#FFFDF9', '#CDB2E6', 0.78);
    hemi.position.set(0, 14, 0);
    this.scene.add(hemi);

    // Key directional light with tightly fitted soft shadows
    const key = new THREE.DirectionalLight('#FFF5E6', 1.25);
    key.position.set(5.5, 13.5, 7.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 30;
    const d = 6.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    this.scene.add(key);

    // Subtle pastel rim light from rear-left for vinyl edge glow
    const rim = new THREE.DirectionalLight('#FFD1E6', 0.55);
    rim.position.set(-7, 6, -8);
    this.scene.add(rim);

    // Pastel studio cyclorama gradient plane behind machine
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 4;
    bgCanvas.height = 256;
    const ctx = bgCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#FAF4EE');
      grad.addColorStop(0.52, '#F4EBF7');
      grad.addColorStop(1, '#E9DDF4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 4, 256);
    }
    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = bgTex;

    // Soft studio pedestal shadow catcher floor below machine
    const studioFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.MeshStandardMaterial({
        color: '#F3EAF5',
        roughness: 0.92,
        metalness: 0.0,
      }),
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = -4.2;
    studioFloor.receiveShadow = true;
    this.scene.add(studioFloor);
  }

  public setBackdropColors(topHex: string, bottomHex: string): void {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 4;
    bgCanvas.height = 256;
    const ctx = bgCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, topHex);
      grad.addColorStop(1, bottomHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 4, 256);
    }
    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = bgTex;
    this.scene.fog = new THREE.Fog(bottomHex, 20, 42);
  }

  public handleResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;

    this.camera.aspect = aspect;

    // Responsive framing: Portrait 9:16 pulls slightly back & higher so full 6.2 width fits inside HUD
    if (aspect < 0.72) {
      this.camera.fov = 47;
      this.baseCamPos.set(0, 11.4, 12.6);
      this.baseCamLook.set(0, 0.25, 0.35);
    } else if (aspect < 1.1) {
      this.camera.fov = 43;
      this.baseCamPos.set(0, 10.2, 11.4);
      this.baseCamLook.set(0, 0.35, 0.45);
    } else {
      // Desktop 16:9 lush close-up angle
      this.camera.fov = 39;
      this.baseCamPos.set(0, 8.9, 10.3);
      this.baseCamLook.set(0, 0.45, 0.4);
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.applyCameraTransform(0);
  }

  public playIntroReveal(): void {
    this.introProgress = 0;
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  public update(dt: number): void {
    this.shakeClock += dt;
    if (this.introProgress < 1) {
      this.introProgress = Math.min(1, this.introProgress + dt / 0.9);
    }
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.1);
    }
    this.applyCameraTransform(this.trauma * this.trauma);
  }

  private applyCameraTransform(shake: number): void {
    const t = this.shakeClock * 38;
    const ox = shake * 0.28 * Math.sin(t * 1.13);
    const oy = shake * 0.24 * Math.cos(t * 1.47);
    const oz = shake * 0.12 * Math.sin(t * 0.91);

    // Smooth cubic ease-out from dramatic front-box close-up to full pusher view
    const ease = 1 - Math.pow(1 - this.introProgress, 3);
    const introStartPos = new THREE.Vector3(0, 5.2, 7.2);
    const introStartLook = new THREE.Vector3(0, 0.5, 2.75);

    const cx = THREE.MathUtils.lerp(introStartPos.x, this.baseCamPos.x, ease);
    const cy = THREE.MathUtils.lerp(introStartPos.y, this.baseCamPos.y, ease);
    const cz = THREE.MathUtils.lerp(introStartPos.z, this.baseCamPos.z, ease);
    const lx = THREE.MathUtils.lerp(introStartLook.x, this.baseCamLook.x, ease);
    const ly = THREE.MathUtils.lerp(introStartLook.y, this.baseCamLook.y, ease);
    const lz = THREE.MathUtils.lerp(introStartLook.z, this.baseCamLook.z, ease);

    this.camera.position.set(cx + ox, cy + oy, cz + oz);
    this.camera.lookAt(lx + ox * 0.35, ly + oy * 0.35, lz);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.resizeObserver.disconnect();
    this.envMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
