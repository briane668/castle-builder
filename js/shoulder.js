// 肩後視角：戰鬥時把鏡頭貼到城主右肩後面。滑鼠（或手指）轉向，準星指哪裡就射哪裡。瞄準結果寫進 G.aim，規則在 lord.js。
import * as T from '../lib/three.module.min.js';
import { bend, straighten } from './land.js';
import { G, ARC } from './game.js';
const { sin, cos, atan2, min, max, abs, hypot, floor, PI } = Math, CELL = 2, V = () => new T.Vector3();
const PARTS = [['head', 6], ['torso', 3], ['leg', 33]];

/** 把模型的三角形放進格子，鏡頭才能很快知道背後有沒有牆。 */
function bake(roots) {
  const P = [], grid = new Map(), v = V();
  for (const g of roots) { g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.visible || m.material.transparent) return; const q = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : q.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(q, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); } }); }
  for (let t = 0; t < P.length; t += 9) { const lo = [0, 1, 2].map(k => floor(min(P[t + k], P[t + 3 + k], P[t + 6 + k]) / CELL)), hi = [0, 1, 2].map(k => floor(max(P[t + k], P[t + 3 + k], P[t + 6 + k]) / CELL)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z), L = grid.get(k); L ? L.push(t) : grid.set(k, [t]); } }
  return { P: new Float32Array(P), grid };
}
const key = (x, y, z) => (x + 200) * 1e6 + (y + 200) * 1e3 + z + 200;
/** 從 o 往 d 看，多遠會碰到東西；far 以內沒有就回傳 far。 */
function cast(w, o, d, far) {
  const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z], c = O.map(v => floor(v / CELL)), st = D.map(v => v < 0 ? -1 : 1), dt = D.map(v => CELL / max(1e-9, abs(v))), nx = O.map((v, k) => ((c[k] + (st[k] > 0 ? 1 : 0)) * CELL - v) / (abs(D[k]) < 1e-9 ? 1e-9 * st[k] : D[k])), P = w.P; let best = far, t0 = 0;
  while (t0 < best) {
    for (const t of w.grid.get(key(c[0], c[1], c[2])) || []) {
      const ax = P[t], ay = P[t + 1], az = P[t + 2], ex = P[t + 3] - ax, ey = P[t + 4] - ay, ez = P[t + 5] - az, fx = P[t + 6] - ax, fy = P[t + 7] - ay, fz = P[t + 8] - az, px = D[1] * fz - D[2] * fy, py = D[2] * fx - D[0] * fz, pz = D[0] * fy - D[1] * fx, det = ex * px + ey * py + ez * pz; if (abs(det) < 1e-9) continue;
      const sx = O[0] - ax, sy = O[1] - ay, sz = O[2] - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const r = (fx * qx + fy * qy + fz * qz) / det; if (r > 0 && r < best) best = r;
    }
    const k = nx[0] < nx[1] ? nx[0] < nx[2] ? 0 : 2 : nx[1] < nx[2] ? 1 : 2; t0 = nx[k]; nx[k] += dt[k]; c[k] += st[k];
  }
  return best;
}

export function makeShoulder({ cam, cv, touchy, fit, roots, unlock, say }) {
  const $ = q => document.querySelector(q), P = new Map(), at = V(), dir = V(), right = V(), up = V(), p0 = V(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), M = new T.Matrix4(), tmp = V(), eyeAt = V(), far = V(), sight = V(), seen = V(), knob = $('#stick'); let world = null, baked = '', slot = null, d = 0, base = cam.fov;
  const locked = () => document.pointerLockElement === cv, lock = () => { if (touchy || !cv.requestPointerLock) return; try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (_) { } };
  const turnBy = (dx, dy, k) => { eye.a -= dx * k; eye.p = min(1.2, max(-1, eye.p + dy * k)); };
  /** 鏡頭朝向，還有準星指到什麼。 */
  function frameOf() { dir.set(-sin(eye.a) * cos(eye.p), -sin(eye.p), -cos(eye.a) * cos(eye.p)); right.set(cos(eye.a), 0, -sin(eye.a)); up.crossVectors(right, dir); }
  const clear = (o, v, len) => { let r = len + .2; for (const [a, b] of [[0, 0], [.2, .15], [-.2, .15], [.2, -.15], [-.2, -.15]]) { tmp.copy(o).addScaledVector(right, a).addScaledVector(up, b); r = min(r, cast(world, tmp, v, len + .2)); } return max(0, r - .2); };
  const eye = {
    on: false, k: 0, slit: 0, a: PI, p: .1, back: 3.4, hide: false, stick: { x: 0, y: 0 }, press() { }, release() { },
    set(v) {
      if (v === eye.on || v && (G.day || G.over)) return; eye.on = v; document.body.classList.toggle('eye', v); P.clear(); eye.still(); eye.release();
      if (!v) { G.aim = null; if (locked()) document.exitPointerLock(); return; }
      const R = roots(), id = R.map(g => g.uuid + g.children.length).join(); if (id !== baked) { baked = id; world = bake(R); }
      const h = G.hero, out = h.nook ? h.nook.face : h.zone === 'yard' || h.zone === 'in' || h.zone === 'stairs' ? h.yaw : 0; eye.a = out + PI; eye.p = h.nook || h.zone === 'yard' || h.zone === 'in' ? .08 : .3; d = 0; lock();
      say(touchy ? '左邊拖曳移動，右邊拖曳轉向' : '滑鼠轉向，左鍵攻擊，V 回到全景');
    },
    still() { eye.stick.x = eye.stick.y = 0; knob.style.display = 'none'; },
    down(e) { // 滑鼠：先鎖住游標，之後左鍵就是動作鍵。觸控：左半邊是搖桿，右半邊轉向
      unlock(); if (e.pointerType === 'mouse') { if (locked()) { if (e.button === 0) eye.press(); return; } lock(); }
      const stick = e.pointerType !== 'mouse' && e.clientX < innerWidth * .42 && ![...P.values()].some(p => p.stick); try { cv.setPointerCapture(e.pointerId); } catch (_) { } P.set(e.pointerId, { x: e.clientX, y: e.clientY, stick }); if (stick) { knob.style.display = 'block'; knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.firstElementChild.style.transform = ''; }
    },
    move(e) {
      if (locked()) return turnBy(e.movementX || 0, e.movementY || 0, .0024); const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (p.stick) { const l = hypot(dx, dy), k = min(1, l / 46) / (l || 1); eye.stick.x = l > 8 ? dx * k : 0; eye.stick.y = l > 8 ? dy * k : 0; knob.firstElementChild.style.transform = `translate(${dx * k * 46}px,${dy * k * 46}px)`; return; } p.x = e.clientX; p.y = e.clientY; turnBy(dx, dy, .0052);
    },
    up(e) { const p = P.get(e.pointerId); P.delete(e.pointerId); if (p && p.stick) eye.still(); if (e.pointerType === 'mouse') eye.release(); },
    wheel(s) { eye.back = min(6, max(1.6, eye.back + s * .4)); },
    keys(q, dt) { eye.a += q * dt * 2; },
    free() { if (locked()) document.exitPointerLock(); },
    /** 標記在鏡頭背後時，該貼左邊還是右邊。 */
    side: (x, z) => (x - cam.position.x) * cos(eye.a) - (z - cam.position.z) * sin(eye.a) < 0 ? -1 : 1,
    /** 全景鏡頭擺好之後呼叫，把它拉到肩後。 */
    camera(dt, shake) {
      const was = eye.k; eye.k = eye.on ? min(1, was + dt * 2.4) : max(0, was - dt * 2.8); if (!eye.k && !was) return; const k = eye.k * eye.k * (3 - 2 * eye.k), h = G.hero; frameOf();
      if (eye.on || world) {
        const low = 1 - .6 * (h.fall || 0); at.set(h.x, h.y + 1.6 * low, h.z); at.y += clear(at, T.Object3D.DEFAULT_UP, .85 * low); at.addScaledVector(right, clear(at, right, .72)); const back = tmp.copy(dir).negate().clone(), want = clear(at, back, eye.back); d = want < d ? want : min(want, d + dt * 9); at.addScaledVector(back, d); at.y = max(.35, at.y); eye.hide = eye.k > .9 && d < 1.15;
        const l = h.nook, peep = eye.on && l && !(h.mv > .25) && abs(atan2(sin(eye.a + PI - l.face), cos(eye.a + PI - l.face))) < ARC; if (l) slot = l; eye.slit = peep ? min(1, eye.slit + dt * 4) : max(0, eye.slit - dt * 5); // 站定在箭孔後面就湊到孔口往外看
        if (slot && eye.slit) { at.lerp(tmp.set(slot.nx + sin(slot.face) * .5, slot.y + 1.95, slot.nz + cos(slot.face) * .5), eye.slit); if (eye.slit > .3) eye.hide = true; }
      }
      p0.copy(cam.position); q0.copy(cam.quaternion); bend(eyeAt.copy(at), true); bend(far.copy(at).addScaledVector(dir, 14), true); sight.copy(far).sub(eyeAt).normalize(); M.lookAt(eyeAt, far, T.Object3D.DEFAULT_UP); q1.setFromRotationMatrix(M); cam.position.lerpVectors(p0, eyeAt, k); if (shake) { cam.position.x += (Math.random() - .5) * shake * .3; cam.position.y += (Math.random() - .5) * shake * .3; } cam.quaternion.slerpQuaternions(q0, q1, k);
      cam.fov = base + (min(74, 58 * fit()) - base) * k; cam.near = eye.k ? .12 : 5; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (!eye.k) eye.hide = false;
    },
    /** 準星指到的地方。身前的垛口不算擋住，因為自己的箭會越過去。靠近敵人會幫忙算提前量，部位看準星靠近頭、身體還是腿。 */
    aim() {
      if (!eye.on || G.day || G.over) { G.aim = null; return; } frameOf(); const o = at, from = eye.slit > .5 ? .6 : d + (['yard', 'in', 'stairs'].includes(G.hero.zone) ? 2 : 3.8); for (let r = 30, i = 0; i < 3; i++) { straighten(tmp.copy(eyeAt).addScaledVector(sight, r)); dir.copy(tmp).sub(o).normalize(); r = min(60, from + cast(world, tmp.copy(o).addScaledVector(dir, from), dir, 80), dir.y < 0 ? -o.y / dir.y : 60); } tmp.copy(o).addScaledVector(dir, from); let far = from + cast(world, tmp, dir, 80); if (dir.y < 0) far = min(far, -o.y / dir.y); let best = 1, f = null, part = 'torso';
      for (const q of G.foes) { if (q.dead || !q.j) continue; for (const [n, i] of PARTS) { bend(seen.set(q.j[i], q.j[i + 1], q.j[i + 2])).sub(eyeAt); /* 地勢會彎，要用畫面上看到的位置比 */ const { x, y, z } = seen, t = seen.dot(sight); if (t < 1 || t > min(70, far + 2)) continue; const m = hypot(x - sight.x * t, y - sight.y * t, z - sight.z * t) / max(.5, t * (touchy ? .06 : .035)); if (m < best) { best = m; f = q; part = n; } } }
      const t = max(from + 2, far); const a = eye.a + PI, turn = atan2(dir.x, dir.z) - a; G.aim = { yaw: a + atan2(sin(turn), cos(turn)), pitch: Math.asin(dir.y), f, part, p: { x: o.x + dir.x * t, y: o.y + dir.y * t, z: o.z + dir.z * t } };
    },
  };
  return eye;
}
