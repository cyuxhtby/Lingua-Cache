/**
 * Locomotion helpers: hop the rig forward and teleport onto the floor.
 */

const hopRigForward = (rig, camera, distance = 3.2) => {
  if (!rig || !camera) return;
  const THREE = window.AFRAME.THREE;
  const camWorld = new THREE.Vector3();
  const dir = new THREE.Vector3();
  camera.object3D.getWorldPosition(camWorld);
  camera.object3D.getWorldDirection(dir);
  dir.y = 0;
  if (dir.lengthSq() < 0.0001) return;
  dir.normalize();

  const rigPos = rig.object3D.position;
  const offsetX = camWorld.x - rigPos.x;
  const offsetZ = camWorld.z - rigPos.z;
  const targetX = camWorld.x + dir.x * distance;
  const targetZ = camWorld.z + dir.z * distance;

  rig.setAttribute('position', {
    x: targetX - offsetX,
    y: rigPos.y,
    z: targetZ - offsetZ,
  });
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

const registerLocomotion = () => {
  if (!window.AFRAME || window.AFRAME.components['ground-teleport']) return;

  window.AFRAME.registerComponent('ground-teleport', {
    schema: {
      rig: { type: 'selector', default: '#rig' },
      camera: { type: 'selector', default: '#player-camera' },
      maxDistance: { type: 'number', default: 20 },
    },

    init() {
      this.marker = document.createElement('a-ring');
      this.marker.setAttribute('radius-inner', 0.16);
      this.marker.setAttribute('radius-outer', 0.3);
      this.marker.setAttribute('rotation', '-90 0 0');
      this.marker.setAttribute('color', '#4ade80');
      this.marker.setAttribute('visible', false);
      this.marker.setAttribute('material', 'shader: flat; opacity: 0.9; transparent: true');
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
};

export { registerLocomotion, hopRigForward, teleportRigTo };
