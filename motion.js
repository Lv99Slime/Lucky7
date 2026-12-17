// Cosmetic only. The engine has already resolved and saved the action.
// This timeline uses elapsed time, never the number of frames or the game RNG.
(function () {
  "use strict";
  const progress = (time, start, length) =>
    Math.max(0, Math.min(1, (time - start) / length));
  const mix = (a, b, p) => a + (b - a) * p;
  const out = (p) => 1 - (1 - p) ** 3;
  const smooth = (p) => p * p * (3 - 2 * p);
  const pop = (p) => 1 + 2.5 * (p - 1) ** 3 + 1.5 * (p - 1) ** 2;

  function place(node, x, y, width, angle = 0, flip = 0, tilt = 0) {
    node.style.transform = `translate3d(${x}px,${y}px,0) perspective(980px) rotateZ(${angle}deg) rotateX(${tilt}deg) rotateY(${flip}deg) scale(${width / 240})`;
  }

  function caption(node, x, y, size, scale = 1, angle = 0) {
    node.style.fontSize = size + "px";
    node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${angle}deg) scale(${scale})`;
  }

  // Each wedge uses the actual card face, with a shared jagged edge between
  // adjacent pieces. A short separation opens the cracks before the impact.
  function fracture(root, card) {
    const rim = [
      [0, 0],
      [37, 0],
      [80, 0],
      [100, 0],
      [100, 37],
      [100, 77],
      [100, 100],
      [64, 100],
      [19, 100],
      [0, 100],
      [0, 57],
      [0, 31],
    ];
    const edges = rim.map(([x, y], i) => [
      x * 0.57 + 22 + (i % 2 ? -5 : 5),
      y * 0.57 + 21,
    ]);
    const pieces = rim.map((point, i) => {
      const j = (i + 1) % rim.length;
      const layer = document.createElement("div");
      layer.className = "scene-pieces";
      layer.style.opacity = 0;
      const face = card.firstElementChild.cloneNode(true);
      const points = [[49, 48], edges[i], point, rim[j], edges[j]];
      face.style.clipPath = `polygon(${points.map(([x, y]) => x + "% " + y + "%").join(",")})`;
      layer.append(face);
      root.append(layer);
      return layer;
    });
    return (x, y, w, angle, elapsed) => {
      const crack = out(progress(elapsed, 0, 145));
      const t = Math.max(0, elapsed - 150) / 1000;
      pieces.forEach((piece, i) => {
        const a = Math.atan2(
          rim[i][1] + rim[(i + 1) % 12][1] - 100,
          rim[i][0] + rim[(i + 1) % 12][0] - 100,
        );
        const d = w * (0.028 * crack + t * (1.4 + (i % 5) * 0.52));
        const gravity = w * (4.6 * t * t - 1.3 * t);
        place(
          piece,
          x + Math.cos(a) * d,
          y + Math.sin(a) * d + gravity,
          w,
          angle + t * ((i % 7) - 3) * 72,
        );
        piece.style.opacity = 1 - progress(t, 0.31, 0.38);
      });
    };
  }

  function particles(canvas, W, H, lucky) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return () => {};
    ctx.scale(ratio, ratio);
    const colors = lucky
      ? ["#fff4be", "#f9bd43", "#ff766b", "#63e6c3", "#a5cdff"]
      : ["#ff602d", "#ffc556", "#fff0c0"];
    const unit = Math.min(W, H);
    return (ms) => {
      ctx.clearRect(0, 0, W, H);
      const t = ms / 1000;
      for (let i = 0; i < (lucky ? 165 : 72); i++) {
        const age = t - (lucky ? (i % 23) * 0.038 : 0);
        if (age < 0) continue;
        const angle = i * 2.39996;
        const speed = 0.32 + ((i * 31) % 97) * 0.008;
        const x = W * (0.5 + Math.cos(angle) * speed * age);
        const y =
          H *
          (0.48 +
            (Math.sin(angle) * speed - (lucky ? 0.48 : 0.12)) * age +
            (lucky ? 0.53 : 0.86) * age * age);
        const size = unit * (0.007 + (i % 5) * 0.0025);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + age * (i % 2 ? 4 : -5));
        ctx.globalAlpha =
          1 - progress(age, lucky ? 1.15 : 0.35, lucky ? 0.65 : 0.45);
        ctx.fillStyle = colors[i % colors.length];
        if (i % 4 === 0) {
          const r = size * (1 + 0.43 * Math.sin(12 * age));
          ctx.beginPath();
          for (let j = 0; j < 8; j++) {
            const length = j % 2 ? r * 0.25 : r;
            ctx.lineTo(
              length * Math.sin((j * Math.PI) / 4),
              length * Math.cos((j * Math.PI) / 4),
            );
          }
          ctx.fill();
        } else {
          ctx.fillRect(
            -size / 2,
            0,
            size,
            size * 0.55 * Math.cos(9 * age + angle),
          );
        }
        ctx.restore();
      }
    };
  }

  function build(root, event, ui) {
    const { before, player, card, kind } = event;
    const lucky = kind === "lucky";
    const bust = kind === "bust";
    const { chinese, face, audio } = ui;
    root.dataset.scene = kind;
    root.innerHTML = `
      <div class="scene-wash"></div><div class="scene-rays"></div>
      <div class="scene-name"><b></b><div>${chinese ? "本輪" : "Round score"}<strong class="scene-score"></strong></div></div>
      <div class="scene-deck"></div><canvas class="scene-fx"></canvas>
      <div class="scene-label"></div><div class="scene-caption"></div><div class="scene-bonus"></div>
      <button class="scene-skip">${chinese ? "輕觸跳過" : "Tap to skip"}  ›</button>`;
    const find = (selector) => root.querySelector(selector);
    find(".scene-name b").textContent = ui.avatar(player) + " " + player.name;
    const score = find(".scene-score");
    const wash = find(".scene-wash");
    const rays = find(".scene-rays");
    const label = find(".scene-label");
    const detail = find(".scene-caption");
    const bonus = find(".scene-bonus");
    const deck = find(".scene-deck");
    label.textContent = lucky
      ? "LUCKY 7"
      : bust
        ? chinese
          ? "爆牌！"
          : "BUST!"
        : "";
    bonus.textContent = lucky ? "+15" : "";
    if (bust)
      detail.textContent = chinese
        ? `兩張 ${card.value} · 本輪 0 分`
        : `Double ${card.value} · 0 points`;

    function makeCard(c, withBack = false) {
      const el = document.createElement("div");
      el.className = "scene-card";
      el.innerHTML =
        face(c).trim() + (withBack ? '<div class="scene-back"></div>' : "");
      root.append(el);
      return el;
    }
    const hand = before.cards.map((c) => ({ card: c, node: makeCard(c) }));
    const lead = makeCard(card, true);
    const match = bust && hand.find((item) => item.card.value === card.value);
    const W = root.clientWidth,
      H = root.clientHeight;
    const cx = W * 0.5,
      cy = H * 0.45;
    const w = Math.min(W * 0.54, H * 0.32, 350);
    const small = Math.min(W / (hand.length + 1.6), H * 0.106, 110);
    const spread = small * 1.08;
    const start = deck.getBoundingClientRect();
    const destination = score.parentElement.getBoundingClientRect();
    const spark = (lucky || bust) && particles(find(".scene-fx"), W, H, lucky);
    const oldCount = new Set(before.cards.map((c) => c.value)).size;
    const flipAt = 435 + (oldCount >= 6 ? 410 : oldCount === 5 ? 195 : 0);
    const landed = flipAt + 415;
    const duration = landed + (lucky ? 2460 : bust ? 1800 : 260);
    const fan = lucky
      ? [...new Map(player.numberCards.map((c) => [c.value, c])).values()].map(
          (c) => {
            if (c.value === card.value) return lead;
            return (
              hand.find((item) => item.card.value === c.value)?.node ||
              makeCard(c)
            );
          },
        )
      : [];
    const broken =
      bust && match ? [fracture(root, match.node), fracture(root, lead)] : [];
    // Keep the face-down card, duplicate fragments and unrevealed result out
    // of the accessibility tree. The actual reveal is available after skip.
    root
      .querySelectorAll(":scope > :not(button)")
      .forEach((el) => el.setAttribute("aria-hidden", "true"));
    let landedSound = false,
      resultSound = false;
    audio.play("draw");

    function frame(t) {
      const after = t - landed;
      const fly = out(progress(t, 0, 405));
      const flip = smooth(progress(t, flipAt, 370));
      const impact = progress(after, -60, 245);
      const flash = Math.sin(impact * Math.PI);
      const fade = 1 - progress(t, duration - 170, 170);
      const fold = out(progress(after, 100, 450));
      const pairWidth = Math.min(W * 0.325, w * 0.79);
      root.style.opacity = fade;
      wash.style.opacity = bust || lucky ? progress(after, -15, 350) : 0;
      rays.style.opacity = 0.15 + (lucky ? fold * 0.85 : 0.26 * flash);
      rays.style.transform = `rotate(${t * 0.009}deg)`;
      deck.style.opacity = 1 - fold;
      lead.style.setProperty("--shine", fly * 190 - 90 + "%");
      place(
        lead,
        mix(start.x + start.width / 2, cx, fly),
        mix(start.y + start.height / 2, cy, fly),
        mix(start.width, w, fly) * (1 + 0.055 * flash),
        mix(12, 0, fly) - 12 * Math.sin(Math.PI * fly),
        180 * (1 - flip),
        -26 * (1 - fly),
      );
      if (!landedSound && after >= -90) {
        landedSound = true;
        audio.play("land");
      }
      if (!resultSound && ((lucky && after >= 625) || (bust && after >= 565))) {
        resultSound = true;
        audio.play(lucky ? "lucky" : "bust");
      }
      const base = lucky ? player.roundScore - 15 : player.roundScore;
      const points = bust
        ? mix(before.score, 0, out(progress(after, 690, 520)))
        : mix(before.score, base, progress(after, -60, 200)) +
          (lucky ? 15 * progress(after, 1910, 170) : 0);
      score.textContent = Math.round(points);
      score.style.transform = `scale(${1 + 0.42 * Math.sin(Math.PI * progress(after, 1900, 350))})`;

      hand.forEach(({ node }, i) => {
        const x = cx + (i - (hand.length - 1) * 0.5) * spread;
        place(node, x, H * 0.785, small);
        node.style.opacity =
          (lucky && !fan.includes(node)) || bust ? 1 - fold : 1;
      });

      if (bust && after >= 0) {
        const crackAt = 565;
        const shake =
          Math.sin(after * 0.09) *
          Math.sin(Math.PI * progress(after, 420, 180)) *
          w *
          0.026;
        const x1 = cx - pairWidth * 0.59,
          x2 = cx + pairWidth * 0.59;
        if (match) {
          const idx = hand.indexOf(match);
          place(
            match.node,
            mix(cx + (idx - (hand.length - 1) * 0.5) * spread, x1, fold) +
              shake,
            mix(H * 0.785, cy, fold),
            mix(small, pairWidth, fold),
            -7 * fold,
          );
          match.node.style.opacity = after < crackAt ? 1 : 0;
          match.node.classList.add("hot");
        }
        lead.classList.add("hot");
        place(
          lead,
          mix(cx, x2, fold) + shake,
          cy,
          mix(w, pairWidth, fold),
          7 * fold,
        );
        if (after >= crackAt && broken.length) {
          lead.style.opacity = 0;
          broken[0](x1, cy, pairWidth, -7, after - crackAt);
          broken[1](x2, cy, pairWidth, 7, after - crackAt);
        }
        const stamp = progress(after, 710, 270);
        label.style.opacity = progress(after, 710, 85);
        caption(
          label,
          cx,
          cy,
          Math.min(W * 0.18, H * 0.17),
          1.95 - 0.95 * pop(stamp),
          -7,
        );
        detail.style.opacity = progress(after, 960, 150);
        caption(detail, cx, H * 0.66, Math.min(W * 0.058, H * 0.052));
        if (after > 700) spark(after - 700);
      } else if (lucky && after >= 0) {
        const fw = Math.min(W * 0.182, H * 0.234);
        fan.forEach((node, i) => {
          const index = hand.findIndex((item) => item.node === node);
          const seat = i - 3;
          const p = out(progress(after, 80 + 37 * i, 545));
          const fromX =
            index < 0 ? cx : cx + (index - (hand.length - 1) * 0.5) * spread;
          const glint = progress(after, 625 + i * 80, 355);
          const jump = Math.sin(Math.PI * glint);
          node.style.opacity = 1;
          node.style.zIndex = i + 5;
          node.classList.toggle("lit", glint > 0);
          place(
            node,
            mix(fromX, cx + seat * fw * 0.64, p),
            mix(
              index < 0 ? cy : H * 0.785,
              H * 0.51 + seat * seat * fw * 0.036,
              p,
            ) -
              jump * fw * 0.22,
            mix(index < 0 ? w : small, fw, p) * (1 + 0.1 * jump),
            seat * 9 * p,
          );
        });
        const title = progress(after, 780, 430);
        label.style.opacity = progress(after, 780, 135);
        caption(
          label,
          cx,
          H * 0.265,
          Math.min(W * 0.167, H * 0.128),
          pop(title),
          -4,
        );
        const cash = smooth(progress(after, 1570, 455));
        bonus.style.opacity =
          progress(after, 1040, 125) * (1 - progress(cash, 0.76, 0.24));
        caption(
          bonus,
          mix(cx, destination.right - 10, cash) +
            Math.sin(Math.PI * cash) * fw * 1.6,
          mix(H * 0.79, destination.top + destination.height / 2, cash),
          Math.min(W * 0.15, H * 0.109),
          pop(progress(after, 1040, 275)) * (1 - 0.6 * cash),
        );
        if (after > 745) spark(after - 745);
      } else {
        label.style.opacity = detail.style.opacity = bonus.style.opacity = 0;
      }
    }
    return { duration, frame };
  }

  let active = null;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function stop(resume = false) {
    if (!active) return;
    const scene = active;
    active = null;
    cancelAnimationFrame(scene.raf);
    if (scene.root.open) scene.root.close();
    scene.root.remove();
    if (resume) scene.done();
  }

  function play(event, ui, done) {
    if (reduced.matches || document.hidden || !window.HTMLDialogElement)
      return false;
    const root = document.createElement("dialog");
    root.className = "draw-scene";
    root.setAttribute("aria-label", ui.chinese ? "揭牌動畫" : "Card reveal");
    document.body.append(root);
    const scene = { root, done };
    active = scene;
    try {
      root.showModal();
      const { duration, frame } = build(root, event, ui);
      const speed = ui.quick ? 2.35 : 1;
      const start = performance.now();
      function tick(now) {
        if (active !== scene) return;
        const time = Math.max(0, now - start) * speed;
        if (time >= duration) return stop(true);
        try {
          frame(time);
        } catch (error) {
          console.warn("Card animation interrupted", error);
          return stop(true);
        }
        scene.raf = requestAnimationFrame(tick);
      }
      root.onclick = () => stop(true);
      root.oncancel = (e) => {
        e.preventDefault();
        stop(true);
      };
      root.querySelector("button").focus({ preventScroll: true });
      tick(start);
      return true;
    } catch (error) {
      // A browser with limited animation support must still reach the resolved turn.
      stop();
      console.warn("Card animation unavailable", error);
      return false;
    }
  }

  window.addEventListener("resize", () => stop(true));
  reduced.addEventListener?.("change", () => stop(true));
  window.Lucky7Motion = {
    play,
    stop,
    busy: () => Boolean(active),
    reduced: () => reduced.matches,
  };
})();
