/**
 * Soft locomotion: glide the rig, teleport to the floor, VR pinch aim.
 */

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

let glideToken = 0;

const getCameraLookXZ = (camera) => {
  const THREE = window.AFRAME.THREE;
  const dir = new THREE.Vector3();
  if (camera && camera.object3D) {
    // Prefer Camera.getWorldDirection (−Z). Fallback for non-camera Object3D.
    if (typeof camera.object3D.getWorldDirection === 'function') {
      camera.object3D.getWorldDirection(dir);
    }
  }
  dir.y = 0;
  if (dir.lengthSq() < 0.0001) {
    dir.set(0, 0, -1);
  } else {
    dir.normalize();
  }
  return dir;
};

const teleportRigTo = (rig, camera, point) => {
  if (!rig || !point) return;
  const THREE = window.AFRAME.THREE;
  const camWorld = new THREE.Vector3();
  const rigPos = new THREE.Vector3();
  rig.object3D.getWorldPosition(rigPos);
  if (camera) {
    camera.object3D.getWorldPosition(camWorld);
  } else {
    camWorld.copy(rigPos);
  }
  const offsetX = camWorld.x - rigPos.x;
  const offsetZ = camWorld.z - rigPos.z;
  rig.setAttribute('position', {
    x: point.x - offsetX,
    y: rigPos.y,
    z: point.z - offsetZ,
  });
};

/** Smoothly move the rig so the camera ends near a world point (reading distance). */
const glideRigToward = (rig, camera, target, opts = {}) => {
  if (!rig || !target) return Promise.resolve();
  const duration = opts.duration || 700;
  const standoff = opts.standoff == null ? 2.4 : opts.standoff;
  const THREE = window.AFRAME.THREE;

  const camWorld = new THREE.Vector3();
  const rigStart = rig.object3D.position.clone();
  if (camera) camera.object3D.getWorldPosition(camWorld);
  else camWorld.set(rigStart.x, rigStart.y + 1.6, rigStart.z);

  const offsetX = camWorld.x - rigStart.x;
  const offsetZ = camWorld.z - rigStart.z;

  // Approach from the viewer's current side of the target so we never leap past it
  const approach = new THREE.Vector3(camWorld.x - target.x, 0, camWorld.z - target.z);
  if (approach.lengthSq() < 0.01) {
    const look = getCameraLookXZ(camera);
    approach.copy(look).multiplyScalar(-1);
  }
  approach.normalize();

  const desiredCam = {
    x: target.x + approach.x * standoff,
    z: target.z + approach.z * standoff,
  };
  const end = {
    x: desiredCam.x - offsetX,
    y: rigStart.y,
    z: desiredCam.z - offsetZ,
  };

  const token = ++glideToken;
  const t0 = performance.now();

  return new Promise((resolve) => {
    const step = (now) => {
      if (token !== glideToken) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - t0) / duration);
      const e = easeInOut(t);
      rig.object3D.position.set(
        mix(rigStart.x, end.x, e),
        rigStart.y,
        mix(rigStart.z, end.z, e)
      );
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        rig.setAttribute('position', { x: end.x, y: end.y, z: end.z });
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
};

const mix = (a, b, t) => a + (b - a) * t;

const registerLocomotion = () => {
  if (!window.AFRAME) return;

  if (!window.AFRAME.components.billboard) {
    window.AFRAME.registerComponent('billboard', {
      schema: {
        // yaw-only keeps cards upright while still facing the reader
        yawOnly: { type: 'boolean', default: true },
      },
      init() {
        this._camWorld = new window.AFRAME.THREE.Vector3();
        this._objWorld = new window.AFRAME.THREE.Vector3();
      },
      tick() {
        const cam = this.el.sceneEl && this.el.sceneEl.camera;
        if (!cam) return;
        cam.getWorldPosition(this._camWorld);
        this.el.object3D.getWorldPosition(this._objWorld);
        const dx = this._camWorld.x - this._objWorld.x;
        const dy = this._camWorld.y - this._objWorld.y;
        const dz = this._camWorld.z - this._objWorld.z;
        // a-plane faces +Z; yaw so +Z points toward the camera
        this.el.object3D.rotation.y = Math.atan2(dx, dz);
        if (!this.data.yawOnly) {
          const flat = Math.hypot(dx, dz) || 0.0001;
          this.el.object3D.rotation.x = -Math.atan2(dy, flat);
        } else {
          this.el.object3D.rotation.x = 0;
        }
        this.el.object3D.rotation.z = 0;
      },
    });
  }

  if (!window.AFRAME.components['ground-teleport']) {
    window.AFRAME.registerComponent('ground-teleport', {
      schema: {
        rig: { type: 'selector', default: '#rig' },
        camera: { type: 'selector', default: '#player-camera' },
        maxDistance: { type: 'number', default: 24 },
      },

      init() {
        this.marker = document.createElement('a-ring');
        this.marker.setAttribute('radius-inner', 0.14);
        this.marker.setAttribute('radius-outer', 0.28);
        this.marker.setAttribute('rotation', '-90 0 0');
        this.marker.setAttribute('color', '#4ade80');
        this.marker.setAttribute('visible', false);
        this.marker.setAttribute('material', 'shader: flat; opacity: 0.85; transparent: true');
        this.el.sceneEl.appendChild(this.marker);

        this.hitPoint = null;
        this.aiming = false;

        this.onPinchStart = () => {
          this.aiming = true;
        };
        this.onPinchEnd = () => {
          if (this.aiming && this.hitPoint) {
            teleportRigTo(this.data.rig, this.data.camera, this.hitPoint);
          }
          this.aiming = false;
          this.hitPoint = null;
          this.marker.setAttribute('visible', false);
        };

        this.el.addEventListener('pinchstarted', this.onPinchStart);
        this.el.addEventListener('pinchended', this.onPinchEnd);
      },

      remove() {
        this.el.removeEventListener('pinchstarted', this.onPinchStart);
        this.el.removeEventListener('pinchended', this.onPinchEnd);
        if (this.marker && this.marker.parentNode) {
          this.marker.parentNode.removeChild(this.marker);
        }
      },

      tick() {
        if (!this.aiming) return;
        const THREE = window.AFRAME.THREE;
        const origin = new THREE.Vector3();
        const direction = new THREE.Vector3(0, -0.4, -1);
        this.el.object3D.getWorldPosition(origin);
        direction
          .applyQuaternion(this.el.object3D.getWorldQuaternion(new THREE.Quaternion()))
          .normalize();

        const floors = [];
        this.el.sceneEl.querySelectorAll('.teleport-floor').forEach((el) => {
          if (el.object3D) floors.push(el.object3D);
        });

        let found = null;
        const vel = direction.multiplyScalar(9);
        const pos = origin.clone();
        const gravity = 0.5;
        const raycaster = new THREE.Raycaster();
        const step = 0.09;

        for (let t = 0; t < 2.4; t += step) {
          const next = pos.clone().addScaledVector(vel, step);
          next.y -= gravity * t * t;
          const seg = next.clone().sub(pos);
          const dist = seg.length();
          if (dist < 0.0001) break;
          raycaster.set(pos, seg.normalize());
          raycaster.far = dist + 0.05;
          const hits = raycaster.intersectObjects(floors, true);
          if (hits.length) {
            if (hits[0].point.distanceTo(origin) <= this.data.maxDistance) {
              found = hits[0].point.clone();
            }
            break;
          }
          pos.copy(next);
        }

        this.hitPoint = found;
        if (found) {
          this.marker.setAttribute('visible', true);
          this.marker.setAttribute('position', `${found.x} ${found.y + 0.03} ${found.z}`);
          this.marker.setAttribute('color', '#4ade80');
        } else {
          this.marker.setAttribute('color', '#f87171');
        }
      },
    });
  }
};

export { registerLocomotion, teleportRigTo, glideRigToward, getCameraLookXZ };
