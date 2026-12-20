(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = matchMedia("(hover: hover) and (pointer: fine)");

  function initProfile() {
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

  function initAmbient() {
    const canvas = $("#haze");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    // Keep fine grain separate from the soft, low-resolution light layer.
    const grain = document.createElement("canvas");
    grain.width = grain.height = 192;
    const pen = grain.getContext("2d");
    const tile = pen.createImageData(grain.width, grain.height);
    for (let i = 0; i < tile.data.length; i += 4) {
      tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = 255;
      tile.data[i + 3] = Math.random() ** 2 * 180;
    }
    pen.putImageData(tile, 0, 0);
    canvas.parentElement.style.setProperty("--grain", `url(${grain.toDataURL()})`);

    // All light positions use fractions of the viewport, including in portrait mode.
    canvas.width = canvas.height = 384;
    ctx.scale(canvas.width, canvas.height);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, "#e5edff");
    light.addColorStop(.24, "#dce8ffbf");
    light.addColorStop(.55, "#c8dcff42");
    light.addColorStop(.8, "#c8dcff09");
    light.addColorStop(1, "#c8dcff00");

    function glow(cx, cy, rx, ry, angle, opacity) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(rx, ry);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = light;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    let x = 0, y = 0, targetX = 0, targetY = 0;
    let frame, last, time = 0;
    function draw() {
      const drift = Math.sin(time * .19);
      const rise = Math.cos(time * .24);
      const pulse = Math.sin(time * .38);
      ctx.fillStyle = "#010205";
      ctx.fillRect(0, 0, 1, 1);
      glow(.18 + drift * .09 + x * .05, .07 + rise * .04 + y * .04,
        .72, .46, -.58 + drift * .17, .22 + pulse * .04);
      glow(.42 + x * .04, -.04 + drift * .07, .54, .23, -.83, .14 - rise * .04);
      glow(.51 + x * .09, .39 + y * .08, .53, .52, 0, .076 + pulse * .018);
      glow(.94 - rise * .07 + x * .06, .84 - drift * .08 + y * .05,
        .62, .35, -.82 - drift * .23, .16 - pulse * .032);
      glow(.61 + drift * .11, 1.08 + y * .03, .61, .24, -.35, .088 + rise * .025);
    }

    function loop(now) {
      if (now - last >= 32) {
        const dt = Math.min((now - last) / 1000, .1);
        last = now;
        time += dt;
        const ease = 1 - Math.exp(-dt * 3);
        x += (targetX - x) * ease;
        y += (targetY - y) * ease;
        draw();
      }
      frame = requestAnimationFrame(loop);
    }
    const card = $(".profile");
    function reset() {
      targetX = targetY = 0;
      card.classList.remove("lit");
    }
    window.addEventListener("pointermove", event => {
      if (!desktop.matches || reduced.matches || event.pointerType !== "mouse") return;
      targetX = event.clientX / innerWidth * 2 - 1;
      targetY = event.clientY / innerHeight * 2 - 1;
      const lit = document.body.classList.contains("opened") && card.contains(event.target);
      card.classList.toggle("lit", lit);
      if (lit) {
        const bounds = card.getBoundingClientRect();
        card.style.setProperty("--light-x", `${event.clientX - bounds.left}px`);
        card.style.setProperty("--light-y", `${event.clientY - bounds.top}px`);
      }
    });
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    desktop.addEventListener("change", reset);

    function start() {
      cancelAnimationFrame(frame);
      reset();
      if (document.hidden) return;
      if (reduced.matches) x = y = 0;
      draw();
      if (!reduced.matches) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    }
    document.addEventListener("visibilitychange", start);
    reduced.addEventListener("change", start);
    start();
  }

  initProfile();
  $("[data-discord]").addEventListener("click", copyDiscord);
  $("#manual-copy").addEventListener("click", event => event.target.select());
  initAmbient();
})();
