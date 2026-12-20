(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(hover: hover) and (pointer: fine)");
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const radians = Math.PI / 180;
  const tau = Math.PI * 2;

  function initProfile(enableGravity) {
    const body = document.body;
    const enter = $("#enter");
    const top = $(".card-top");
    const details = $(".details");
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const identity = [...document.querySelectorAll(".identity > *")];
    const easing = "cubic-bezier(.22,1,.36,1)";
    const flash = $("#flash");
    let entering = false;

    async function showProfile(open, event) {
      if (entering || body.classList.contains("opened") === open) return;
      // iOS requires the permission call in the same gesture, before any await.
      if (open) enableGravity();
      flash.getAnimations().forEach(animation => animation.cancel());
      if (open && !reduced.matches) {
        entering = true;
        flash.style.left = `${event?.detail ? event.clientX : innerWidth / 2}px`;
        flash.style.top = `${event?.detail ? event.clientY : innerHeight / 2}px`;
        flash.animate([
          { opacity: 0, transform: "scale(.03)" },
          { opacity: .43, transform: "scale(.34)", offset: .22 },
          { opacity: 0, transform: "scale(1.7)" }
        ], { duration: 720, easing: "ease-out" });
        await enter.animate([
          { opacity: 1, scale: 1, filter: "blur(0)" },
          { opacity: 0, scale: 1.06, filter: "blur(6px)" }
        ], { duration: 140, easing: "ease-out" }).finished;
        entering = false;
      }

      const before = identity.map(part => part.getBoundingClientRect());
      if (!open) hideToast();
      body.classList.toggle("opened", open);
      enter.hidden = open;
      top.hidden = details.hidden = !open;
      details.style.setProperty("--intro", open ? "190ms" : "0ms");
      if (!reduced.matches) {
        if (!open) {
          enter.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
            { duration: 380, easing });
        }
        // Only the shared identity moves during the transition; the panel stays fixed.
        identity.forEach(part => part.motion?.cancel());
        const after = identity.map(part => part.getBoundingClientRect());
        identity.forEach((part, i) => {
          const a = before[i], b = after[i];
          const dx = a.left - b.left + (a.width - b.width) / 2;
          const dy = a.top - b.top + (a.height - b.height) / 2;
          part.motion = part.animate([
            { translate: `${dx}px ${dy}px`, scale: a.width / b.width, filter: "blur(0)" },
            { filter: desktop.matches ? "blur(2px)" : "none", offset: .38 },
            { translate: "0 0", scale: 1, filter: "blur(0)" }
          ], { duration: 510 + i * 36, easing });
        });
      }
      const focus = open ? tabs.find(tab => tab.tabIndex === 0) : enter;
      if (document.hasFocus()) focus.focus({ preventScroll: true });
    }

    document.addEventListener("click", event => {
      if (!body.classList.contains("opened")) showProfile(true, event);
    });
    $("#back").addEventListener("click", event => {
      event.stopPropagation();
      showProfile(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        if ($("#toast").classList.contains("visible")) hideToast();
        else showProfile(false);
      }
      if (event.key === "Enter" && event.target === body) showProfile(true);
    });

    function chooseTab(index) {
      if (tabs[index].tabIndex === 0) return;
      hideToast();
      details.style.removeProperty("--intro");
      tabs.forEach((tab, i) => {
        tab.setAttribute("aria-selected", i === index);
        tab.tabIndex = i === index ? 0 : -1;
        document.getElementById(tab.getAttribute("aria-controls")).hidden = i !== index;
      });
      $(".tabs").style.setProperty("--offset", `${index * 100}%`);
      if (document.hasFocus()) tabs[index].focus({ preventScroll: true });
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => chooseTab(i));
      tab.addEventListener("keydown", event => {
        const next = {
          ArrowRight: (i + 1) % tabs.length,
          ArrowLeft: (i + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        chooseTab(next);
      });
    });
  }

  function initStatus() {
    const status = $(".status span");
    const phrases = [status.textContent, "jailbreak & root", "russia • 300hz"];
    let active = 0;
    setInterval(() => {
      if (document.hidden) return;
      const old = status.textContent;
      active = (active + 1) % phrases.length;
      status.textContent = phrases[active];
      if (reduced.matches) return;
      const outgoing = document.createElement("span");
      outgoing.setAttribute("aria-hidden", "true");
      outgoing.textContent = old;
      status.after(outgoing);
      const slide = { duration: 380, easing: "cubic-bezier(.4,0,.2,1)" };
      outgoing.animate([
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(-100%)" }
      ], slide).onfinish = () => outgoing.remove();
      status.animate([
        { opacity: 0, transform: "translateY(100%)" },
        { opacity: 1, transform: "translateY(0)" }
      ], slide);
    }, 4200);
  }

  let toastTimer;
  function hideToast() {
    clearTimeout(toastTimer);
    $("#toast").classList.remove("visible");
    $("#toast").inert = true;
  }
  async function copyDiscord() {
    const name = $("[data-discord] span").textContent;
    const toast = $("#toast");
    const field = $("#manual-copy");
    let copied = false;
    try {
      await navigator.clipboard.writeText(name);
      copied = true;
    } catch { /* Offer a selectable name when clipboard access is unavailable. */ }
    clearTimeout(toastTimer);
    toast.inert = false;
    $("#toast span").textContent = copied ? "Ник Discord скопирован" : "Скопируйте ник Discord вручную";
    toast.className = copied ? "visible success" : "visible manual";
    field.hidden = copied;
    if (!copied) {
      field.value = name;
      field.focus({ preventScroll: true });
      field.select();
    }
    toastTimer = setTimeout(hideToast, copied ? 2500 : 10000);
  }

  function initPointer() {
    const cursor = $(".cursor");
    const card = $(".profile");
    let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0, last = 0, panel;
    function follow(now) {
      const factor = 1 - Math.exp(-Math.min(now - last, 50) / 63);
      last = now;
      x += (targetX - x) * factor;
      y += (targetY - y) * factor;
      cursor.style.setProperty("--dx", `${x - targetX}px`);
      cursor.style.setProperty("--dy", `${y - targetY}px`);
      if (panel) {
        card.style.setProperty("--light-x", `${x - panel.left}px`);
        card.style.setProperty("--light-y", `${y - panel.top}px`);
      }
      frame = Math.abs(x - targetX) + Math.abs(y - targetY) > .1 ? requestAnimationFrame(follow) : 0;
    }
    function reset() {
      document.body.classList.remove("tracking");
      cursor.classList.remove("down", "hot");
      card.classList.remove("lit");
      panel = null;
    }
    window.addEventListener("pointermove", event => {
      if (!desktop.matches || reduced.matches || event.pointerType !== "mouse") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!document.body.classList.contains("tracking")) {
        x = targetX;
        y = targetY;
        document.body.classList.add("tracking");
      }
      panel = card.contains(event.target) ? card.getBoundingClientRect() : null;
      card.classList.toggle("lit", !!panel);
      cursor.classList.toggle("hot", !!event.target.closest("button, a"));
      cursor.style.transform = `translate3d(${targetX}px,${targetY}px,0)`;
      if (!frame) frame = requestAnimationFrame(follow);
    });
    window.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch") reset();
      else cursor.classList.add("down");
    });
    window.addEventListener("pointerup", () => cursor.classList.remove("down"));
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    desktop.addEventListener("change", reset);
    reduced.addEventListener("change", reset);
  }

  // Project gravity into device coordinates, then rotate it into screen coordinates.
  function createGravity(device = window) {
    let rawX = 0, rawY = 1, asked = false, lastOrientation = -Infinity;
    const gravity = { angle: 0, strength: 1, enable };
    const { screen, navigator } = device;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    function project() {
      const angle = (screen.orientation?.angle ?? device.orientation ?? 0) * radians;
      const magnitude = Math.hypot(rawX, rawY);
      // A phone lying flat has no well-defined downhill direction.
      if (magnitude > .075) {
        gravity.angle = Math.atan2(rawX, rawY) - angle;
      }
      gravity.strength = clamp(magnitude, .15, 1.4);
    }
    function orientation({ beta, gamma }) {
      if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
      lastOrientation = performance.now();
      rawX = Math.cos(beta * radians) * Math.sin(gamma * radians);
      rawY = Math.sin(beta * radians);
      project();
    }
    function motion({ accelerationIncludingGravity: acceleration }) {
      if (performance.now() - lastOrientation < 600 || !acceleration) return;
      if (!Number.isFinite(acceleration.x) || !Number.isFinite(acceleration.y)) return;
      const scale = (ios ? 1 : -1) / 9.81;
      rawX = acceleration.x * scale;
      rawY = -acceleration.y * scale;
      project();
    }
    function listen() {
      device.addEventListener("deviceorientation", orientation, { passive: true });
      device.addEventListener("devicemotion", motion, { passive: true });
      screen.orientation?.addEventListener?.("change", project);
      device.addEventListener("orientationchange", project);
    }
    function enable() {
      if (asked || reduced.matches || (desktop.matches && !ios && !navigator.maxTouchPoints)) return;
      asked = true;
      try {
        const Orientation = device.DeviceOrientationEvent;
        const Motion = device.DeviceMotionEvent;
        const sensor = Orientation?.requestPermission ? Orientation : Motion;
        if (sensor?.requestPermission) {
          // Both sensor APIs share one permission on iOS Safari.
          sensor.requestPermission().then(answer => {
            if (answer === "granted") listen();
          }).catch(() => {});
        } else if (Orientation || Motion) {
          listen();
        }
      } catch { /* The water is still interactive with a pointer or a touch. */ }
    }
    return gravity;
  }

  // Coordinates s (along the free surface) and d (down into the water) turn
  // with the liquid. The viewport and all of the profile DOM stay stationary.
  class WaterSurface {
    constructor(gravity) {
      this.gravity = gravity;
      this.angle = this.spin = this.time = 0;
      this.strength = 1;
      this.drops = [];
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      this.unit = Math.min(width, height);
      this.radius = Math.ceil(Math.hypot(width, height) / 2) + 6;
      this.n = clamp(Math.ceil(this.radius / 2.4), 170, 480);
      this.spacing = 2 * this.radius / this.n;
      this.displacement = new Float32Array(this.n + 1);
      this.velocity = new Float32Array(this.n + 1);
      this.accel = new Float32Array(this.n + 1);
      this.surface = new Float32Array(this.n + 1);
      this.drops.length = 0;
      this.geometry();
    }

    geometry() {
      this.cos = Math.cos(this.angle);
      this.sin = Math.sin(this.angle);
      this.wall = Math.min(this.width / Math.abs(this.cos), this.height / Math.abs(this.sin)) / 2;
      const t = this.time;
      const amplitude = Math.min(75, this.unit * .093, this.wall * .17);
      const first = Math.max(0, Math.round((this.radius - this.wall) / this.spacing));
      let total = 0;
      for (let i = 0; i <= this.n; i++) {
        const x = (i * this.spacing - this.radius) * Math.PI / this.wall;
        // Long, low swells provide continuous energy even between interactions.
        const swell = .69 * Math.cos(x + .52 * Math.sin(t * .55) - .16)
          + .28 * Math.sin(2.23 * x - t * .84 + .6)
          + .13 * Math.sin(3.21 * x + t * .69)
          + .055 * Math.cos(5.15 * x - t * 1.36);
        this.surface[i] = this.displacement[i] + amplitude * swell;
        if (i >= first && i <= this.n - first) total += this.surface[i];
      }
      // Remove the mean displacement so splashes cannot fill or drain the tank.
      const offset = Math.min(this.unit * .115, this.height * .058) - total / (this.n - 2 * first + 1);
      for (let i = 0; i <= this.n; i++) this.surface[i] += offset;
    }

    at(s) {
      const f = clamp((s + this.radius) / this.spacing, 0, this.n - .0001);
      const i = Math.floor(f);
      return this.surface[i] + (this.surface[i + 1] - this.surface[i]) * (f - i);
    }

    local(x, y) {
      x -= this.width / 2;
      y -= this.height / 2;
      return { s: x * this.cos - y * this.sin, d: x * this.sin + y * this.cos };
    }

    impulse(s, speed, size) {
      const center = (s + this.radius) / this.spacing;
      const spread = size / this.spacing;
      const first = Math.max(0, Math.floor(center - spread * 4));
      const end = Math.min(this.n, Math.ceil(center + spread * 4));
      for (let i = first; i <= end; i++) {
        const r = ((i - center) / spread) ** 2;
        // Depression in the middle, displaced liquid on either side.
        const impact = speed * (1 - r) * Math.exp(-.5 * r);
        this.velocity[i] = clamp(this.velocity[i] + impact, -1150, 1150);
      }
    }

    splash(s, amount) {
      const power = clamp(this.unit / 650, .66, 1.24);
      const count = Math.ceil(amount * (desktop.matches ? 24 : 14));
      for (let i = 0; i < count && this.drops.length < 95; i++) {
        const x = s + (Math.random() - .5) * 55 * power;
        const y = this.at(x) - 3;
        const vx = (Math.random() - .5) * 440 * amount * power;
        const vy = -(110 + 360 * Math.random()) * power * Math.sqrt(amount);
        this.drops.push({
          x: x * this.cos + y * this.sin, y: y * this.cos - x * this.sin,
          vx: vx * this.cos + vy * this.sin, vy: vy * this.cos - vx * this.sin,
          radius: (.6 + Math.random() ** 3 * 3.2) * power, age: 0
        });
      }
    }

    step(dt) {
      this.time += dt;
      this.strength += (this.gravity.strength - this.strength) * dt * 5;
      const delta = this.gravity.angle - this.angle;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      const torque = turn * 30 * this.strength - this.spin * 7.6;
      this.spin = clamp(this.spin + torque * dt, -5, 5);
      this.angle += this.spin * dt;

      // Fixed-step damped wave equation with a viscous velocity Laplacian.
      // Keep the Courant number below 1 at every screen size.
      const h = this.displacement, v = this.velocity;
      const speed = Math.min(.72 * this.spacing / dt, clamp(this.unit * .46, 210, 510) * Math.sqrt(this.strength));
      const propagation = (speed / this.spacing) ** 2;
      const limit = this.unit * .2;
      const left = Math.max(0, Math.floor((this.radius - this.wall) / this.spacing));
      const right = this.n - left;
      for (let i = 0; i <= this.n; i++) {
        const prev = i === left ? i + 1 : Math.max(0, i - 1);
        const next = i === right ? i - 1 : Math.min(this.n, i + 1);
        const curvature = h[prev] + h[next] - 2 * h[i];
        const viscosity = 10 * (v[prev] + v[next] - 2 * v[i]);
        const x = (i * this.spacing - this.radius) / this.wall;
        const slosh = clamp(torque, -16, 16) * this.unit * .31 * x * Math.exp(-4 * Math.abs(1 - Math.abs(x)));
        this.accel[i] = propagation * curvature + viscosity - 1.9 * v[i] - 9 * this.strength * h[i] + slosh;
      }
      for (let i = 0; i <= this.n; i++) {
        v[i] += this.accel[i] * dt;
        h[i] = clamp(h[i] + v[i] * dt, -limit, limit);
      }
      if (Math.abs(this.spin) > .67 && this.time > (this.nextSplash || 0)) {
        const s = Math.sign(this.spin) * this.wall * .88;
        this.impulse(s, -330, 29);
        this.splash(s, Math.min(.9, Math.abs(this.spin) * .32));
        this.nextSplash = this.time + .22;
      }
      const g = 1250 * this.strength;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const drop = this.drops[i];
        drop.age += dt;
        drop.vx += g * this.sin * dt;
        drop.vy += g * this.cos * dt;
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        const s = drop.x * this.cos - drop.y * this.sin;
        const d = drop.x * this.sin + drop.y * this.cos;
        if (drop.age > 2 || (drop.age > .07 && d >= this.at(s))) {
          if (drop.age <= 2) this.impulse(s, drop.radius * 13, 9);
          this.drops.splice(i, 1);
        }
      }
    }
  }

  // Rasterise the shallow, reflective part of the liquid in a small offscreen
  // strip. Each column projects a series of water facets from back to front.
  class Reflections {
    constructor(model) {
      this.model = model;
      this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
      this.rows = desktop.matches ? 64 : 48;
      this.phases = [];
      for (let j = 0; j <= this.rows; j++) {
        const z = j / this.rows;
        this.phases.push([6.7, -8.5, 15, -21, 33].flatMap(k => [Math.cos(k * z), Math.sin(k * z)]));
      }
    }

    resize() {
      const { unit, radius } = this.model;
      this.scale = clamp(unit / 730, .6, 1.5);
      this.resolution = Math.min(desktop.matches ? 1.18 : 1.38, 1630 / (2 * radius));
      this.canvas.width = Math.ceil(2 * radius * this.resolution);
      this.canvas.height = Math.ceil((unit * .78 + 35) * this.resolution);
      this.image = this.ctx.createImageData(this.canvas.width, this.canvas.height);
      this.pixels = new Uint32Array(this.image.data.buffer);
    }

    draw(ctx) {
      const { model, rows, pixels, scale, resolution, canvas } = this;
      const { radius, time: t, cos, sin, width, height } = model;
      const extent = Math.ceil((width * Math.abs(cos) + height * Math.abs(sin)) / 2) + 3;
      const stride = canvas.width, middle = Math.floor(canvas.height / 2);
      const first = Math.max(0, Math.floor((radius - extent) * resolution));
      // Only upload pixels around the surface, even on a tall portrait display.
      let minimum = 0, maximum = 0;
      for (const height of model.surface) {
        minimum = Math.min(minimum, height);
        maximum = Math.max(maximum, height);
      }
      const top = Math.max(0, Math.floor(middle + (minimum - 52 * scale) * resolution));
      const bottom = Math.min(canvas.height, Math.ceil(middle + (maximum + 100 * scale) * resolution));
      const columns = stride - first * 2;
      pixels.fill(0, top * stride, bottom * stride);
      ctx.beginPath();
      for (let i = first; i < stride - first; i++) {
        const s = i / resolution - radius;
        const x = s / scale;
        const surface = model.at(s);
        const slope = (model.at(s + 3) - model.at(s - 3)) / 6;
        const base = middle + surface * resolution;
        const a = x * .014 + t * .75 + Math.sin(x * .006 - t * .8);
        const b = x * .023 - t * .87 + Math.cos(x * .014 + t * .52);
        const c = x * .051 + t * 1.2 + Math.cos(b) * .8;
        const d = x * .093 - t * 1.48 + Math.sin(a) + Math.cos(c) * .44;
        const e = x * .174 + t * 1.6 + Math.sin(d) * .65;
        const a1 = 11 * Math.sin(a), a2 = 11 * Math.cos(a);
        const b1 = 5 * Math.sin(b), b2 = 5 * Math.cos(b);
        const c1 = 2.8 * Math.sin(c), c2 = 2.8 * Math.cos(c);
        const d1 = 1.4 * Math.sin(d), d2 = 1.4 * Math.cos(d);
        const e1 = .62 * Math.sin(e), e2 = .62 * Math.cos(e);
        const gloss = .54 + .46 * Math.cos(a * .54 + slope) ** 2 + .09 * Math.sin(c);
        let last = base, previous = 0, crest = base;
        for (let j = 0; j <= rows; j++) {
          const p = this.phases[j], z = j / rows;
          const ripple = a1 * p[0] + a2 * p[1] + b1 * p[2] + b2 * p[3]
            + c1 * p[4] + c2 * p[5] + d1 * p[6] + d2 * p[7] + e1 * p[8] + e2 * p[9];
          const y = base + resolution * scale * (z * 45 - 11 + ripple * (.41 + z * .59) + slope * z * 11);
          if (y < crest) crest = y;
          if (!j) {
            last = y;
            previous = 105 * gloss;
            continue;
          }
          const normal = (y - last) * rows / (scale * resolution) + 16 * slope;
          const shine = 205 / (1 + ((normal - 28) * .081) ** 2)
            + 153 / (1 + ((normal - 101) * .12) ** 2);
          const rim = 142 / (1 + ((z - .085) * 32) ** 2);
          const light = Math.min(255, 7 + gloss * (shine + rim + 12 * (1 + Math.cos(z * 17 + a))));
          const alpha = clamp((1 - z) * 2.45, 0, 1) * 255;
          // A fold can project backwards. Paint the nearer face over the farther face.
          const start = Math.round(Math.min(last, y));
          const end = Math.round(Math.max(last, y));
          for (let k = start; k < end; k++) {
            const mix = (k + .5 - last) / (y - last);
            const value = (previous + (light - previous) * mix) | 0;
            pixels[k * stride + i] = (alpha << 24) | (value * 0x010101);
          }
          last = y;
          previous = light;
        }
        ctx.lineTo(s, (crest - middle) / resolution);
      }
      this.ctx.putImageData(this.image, 0, 0, first, top, columns, bottom - top);
      ctx.drawImage(canvas, first, top, columns, bottom - top,
        first / resolution - radius, (top - middle) / resolution, columns / resolution, (bottom - top) / resolution);
      ctx.strokeStyle = "#ffffff9c";
      ctx.lineWidth = .88;
      ctx.stroke();
    }
  }

  // Spread light rays from adjacent surface normals. A small secondary canvas
  // models scattering at depth and avoids drawing sharp individual rays.
  function makeCaustics(model) {
    const light = document.createElement("canvas");
    light.width = 288;
    light.height = 108;
    const pen = light.getContext("2d");
    return function drawCaustics(ctx) {
      const { time, unit, radius } = model;
      const length = unit * .64;
      pen.setTransform(light.width / (2 * radius), 0, 0, light.height / length, light.width / 2, 20);
      pen.clearRect(-radius, -unit, 2 * radius, 2 * unit);
      const beam = pen.createLinearGradient(0, -unit * .08, 0, unit * .52);
      beam.addColorStop(0, "#ffffffca");
      beam.addColorStop(.28, "#ffffff79");
      beam.addColorStop(.65, "#ffffff1d");
      beam.addColorStop(1, "#ffffff00");
      pen.fillStyle = beam;
      const spacing = radius / 126;
      for (let i = -radius; i < radius; i += spacing) {
        const slope = (model.at(i + 30) - model.at(i - 30)) / 60;
        const angle = .21 * slope + .16 * Math.sin(i / 137 + time * .24);
        const focus = Math.cos(i * .026 - time * .35 + 2 * slope);
        pen.globalAlpha = .08 + .32 * focus ** 4;
        pen.beginPath();
        pen.moveTo(i - spacing, model.at(i) - 30);
        pen.lineTo(i + spacing, model.at(i) - 30);
        pen.lineTo(i + angle * unit + 6 * spacing, unit * .52);
        pen.lineTo(i + angle * unit - 6 * spacing, unit * .52);
        pen.fill();
      }
      ctx.globalAlpha = .18;
      ctx.drawImage(light, -radius, -20 * length / light.height, 2 * radius, length);
    };
  }

  function makeBubble() {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const ctx = sprite.getContext("2d");
    const fill = ctx.createRadialGradient(30, 28, 4, 32, 32, 29);
    fill.addColorStop(0, "#0505059c");
    fill.addColorStop(.64, "#101010c0");
    fill.addColorStop(.9, "#dddddd95");
    fill.addColorStop(1, "#ffffff12");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, tau);
    ctx.fill();
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.arc(32, 32, 22, 3.75, 4.7);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, 23, .6, 1.2);
    ctx.stroke();
    return sprite;
  }

  function initWater(gravity) {
    const canvas = $("#water");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const model = new WaterSurface(gravity);
    const reflections = new Reflections(model);
    const caustics = makeCaustics(model);
    const bubble = makeBubble();
    const bubbles = [];
    let dpr, fill, frame, last, timer, accumulator = 0;

    // A small tiled luminance texture keeps the gradient from banding.
    const grain = document.createElement("canvas");
    grain.width = grain.height = 144;
    const pen = grain.getContext("2d");
    const tile = pen.createImageData(144, 144);
    for (let i = 0; i < tile.data.length; i += 4) {
      tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = 255;
      tile.data[i + 3] = Math.random() ** 2 * 7;
    }
    pen.putImageData(tile, 0, 0);
    $(".liquid").style.setProperty("--grain", `url(${grain.toDataURL()})`);

    function resize() {
      const width = Math.max(canvas.clientWidth, 1), height = Math.max(canvas.clientHeight, 1);
      model.resize(width, height);
      dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2700000 / (width * height)));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      reflections.resize();
      fill = ctx.createLinearGradient(0, -model.unit * .08, 0, model.unit * .55);
      fill.addColorStop(0, "#292929");
      fill.addColorStop(.2, "#202020");
      fill.addColorStop(.55, "#101010");
      fill.addColorStop(1, "#040404");
      bubbles.length = 0;
      const count = clamp(Math.round(width * height / 3800), 80, 360);
      for (let i = 0; i < count; i++) {
        bubbles.push({
          s: (Math.random() * 2 - 1) * model.radius,
          depth: Math.random() * model.radius * (i % 3 ? 1 : .24),
          r: .62 + Math.random() ** 4 * (i % 3 ? 4.8 : 2),
          phase: Math.random() * tau
        });
      }
      draw();
    }

    function draw() {
      const { width, height, radius, time, unit } = model;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width * .5, height * .5);
      ctx.save();
      ctx.rotate(-model.angle);
      ctx.beginPath();
      ctx.moveTo(-radius, radius);
      for (let i = 0; i <= model.n; i++) ctx.lineTo(i * model.spacing - radius, model.surface[i]);
      ctx.lineTo(radius, radius);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.save();
      ctx.clip();
      caustics(ctx);
      ctx.restore();
      reflections.draw(ctx);
      const visible = (width * Math.abs(model.cos) + height * Math.abs(model.sin)) / 2 + 6;
      for (const b of bubbles) {
        const r = b.r * clamp(unit / 600, .64, 1.15);
        const s = b.s + Math.sin(time * .65 + b.phase) * 9;
        if (Math.abs(s) > visible) continue;
        const range = b.r < 2.7 && b.depth < radius * .24 ? radius * .24 : radius;
        const depth = (b.depth + range - (time * (5 + r * 3)) % range) % range;
        const y = depth + model.at(s) * Math.exp(-depth / 190);
        if (depth < 6) continue;
        ctx.globalAlpha = Math.min(.94, depth / 28, (range - depth) / 30) * Math.exp(-depth / (radius * .68));
        ctx.drawImage(bubble, s - r, y - r, r * 2, r * 2);
      }
      ctx.restore();
      for (const drop of model.drops) {
        const r = drop.radius;
        ctx.drawImage(bubble, drop.x - r, drop.y - r, 2 * r, 2 * r);
      }
    }

    const step = 1 / 120;
    function loop(now) {
      const elapsed = (now - last) / 1000;
      if (elapsed >= .0078) {
        last = now;
        accumulator += Math.min(elapsed, .05);
        while (accumulator >= step) {
          model.step(step);
          accumulator -= step;
        }
        model.geometry();
        draw();
      }
      frame = requestAnimationFrame(loop);
    }
    function start() {
      cancelAnimationFrame(frame);
      if (!reduced.matches && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else if (reduced.matches) {
        model.drops.length = 0;
        draw();
      }
    }
    let previous;
    window.addEventListener("pointermove", event => {
      if (reduced.matches) return;
      const { s, d } = model.local(event.clientX, event.clientY);
      const gap = d - model.at(s);
      const old = previous;
      previous = { s, d, gap, time: event.timeStamp };
      if (!old || event.timeStamp - old.time > 160 || Math.abs(gap) > 85) return;
      const speed = Math.hypot(s - old.s, d - old.d);
      const force = Math.min(165, speed * 7) * (1 - Math.abs(gap) / 85);
      model.impulse(s, force * (d < old.d ? -.7 : 1), 19);
      if (gap * old.gap < 0 && speed > 6) model.splash(s, .42);
    }, { passive: true });
    window.addEventListener("pointerdown", event => {
      if (event.button !== 0 || reduced.matches) return;
      const point = model.local(event.clientX, event.clientY);
      const s = clamp(point.s, -model.wall, model.wall);
      const size = clamp(model.unit * .05, 21, 46);
      model.impulse(s, 1000, size);
      model.splash(s, 1);
    }, { passive: true });
    window.addEventListener("resize", () => {
      clearTimeout(timer);
      timer = setTimeout(resize, 90);
    });
    document.addEventListener("visibilitychange", start);
    reduced.addEventListener("change", start);
    resize();
    start();
  }

  const gravity = createGravity();
  initPointer();
  initProfile(gravity.enable);
  initStatus();
  $("[data-discord]").addEventListener("click", copyDiscord);
  $("#manual-copy").addEventListener("click", event => event.target.select());
  initWater(gravity);
})();
