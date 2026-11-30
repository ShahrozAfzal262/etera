import { useEffect, useRef } from "react";

const BLOOM_SRC = "/images/hero/bloom.jpg";
const BOTTLE_SRC = "/images/hero/bottle.jpg";

// Animation ke marhale. Scroll 0% = 0, scroll 100% = TL.clear.
// (Pehle ye seconds the; ab scroll ki position se chalte hain.)
export const TL = {
  lift: 1.0,      // petals apni jagah se uth kar orbit (chhallon) par jana shuru
  collapse: 4.6,  // orbit chhote ho kar beech mein simatna shuru
  burst: 6.5,     // beech mein roshni
  bottleIn: 6.2,  // bottle ubharna shuru (phool iske andar nazar aate hain)
  inside: 7.6,    // bottle ke andar phool dheere dheere gayab
  clear: 9.2,     // sirf bottle
};
export const BOTTLE_AT = 6.6; // is marhale par "01" se "02" ho jata hai

const FOLLOW = 4;     // scroll ke peeche kitni narmi se chale (kam = zyada smooth)
const IDLE_SPIN = 0.18; // scroll ruk jaye to bhi petals itni raftaar se ghoomti rehti hain

const SPACING = 44; // petal ke tukron ka faasla (image pixels)
const PATCH_R = 46; // har petal tukre ka radius

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (x) => x * x * (3 - 2 * x);
const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const lerp = (a, b, k) => a + (b - a) * k;

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tasveer ke kinare narmi se gayab (chokor frame nazar nahi aata)
function feather(img) {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.setTransform(1, 0, 0, H / W, W / 2, H / 2);
  const v = g.createRadialGradient(0, 0, 0, 0, 0, W / 2);
  v.addColorStop(0.68, "rgba(0,0,0,1)");
  v.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = v;
  g.fillRect(-W / 2, -W / 2, W, W);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  return { c, g, W, H };
}

// Phoolon ki tasveer ko narm, gol kinaron wale "petal" tukron mein baant-te hain.
// Kala hissa transparent hota hai, is liye ghoomte waqt sirf phool/petal nazar aate hain.
function buildPetals(src) {
  const { c, g, W, H } = feather(src);
  const data = g.getImageData(0, 0, W, H).data;
  const lumAt = (x, y) => {
    const i = (y * W + x) * 4;
    return ((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) * data[i + 3]) / 255;
  };
  const rand = rng(19);
  const petals = [];
  const D = PATCH_R * 2;

  for (let y0 = SPACING / 2; y0 < H; y0 += SPACING) {
    for (let x0 = SPACING / 2; x0 < W; x0 += SPACING) {
      const cx = Math.round(Math.min(W - 1, Math.max(0, x0 + (rand() - 0.5) * 14)));
      const cy = Math.round(Math.min(H - 1, Math.max(0, y0 + (rand() - 0.5) * 14)));

      let sum = 0;
      let n = 0;
      for (let y = cy - 20; y <= cy + 20; y += 4) {
        for (let x = cx - 20; x <= cx + 20; x += 4) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          sum += lumAt(x, y);
          n++;
        }
      }
      if (!n || sum / n < 24) continue;

      const pc = document.createElement("canvas");
      pc.width = D;
      pc.height = D;
      const pg = pc.getContext("2d", { willReadFrequently: true });
      pg.drawImage(c, cx - PATCH_R, cy - PATCH_R, D, D, 0, 0, D, D);
      const im = pg.getImageData(0, 0, D, D);
      const p = im.data;
      for (let y = 0; y < D; y++) {
        for (let x = 0; x < D; x++) {
          const i = (y * D + x) * 4;
          const d = Math.hypot(x - PATCH_R, y - PATCH_R) / PATCH_R;
          const soft = 1 - smooth(clamp01((d - 0.45) / 0.55));
          const lum = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
          const key = clamp01((lum - 14) / 50);
          p[i + 3] = p[i + 3] * soft * key;
        }
      }
      pg.putImageData(im, 0, 0);

      const hx = cx - W / 2;
      const hy = cy - H / 2;
      petals.push({
        canvas: pc,
        hx,
        hy,
        phase: Math.atan2(hy, hx) + (rand() - 0.5) * 0.6,
        ring: 0.82 + rand() * 0.32,
        inner: 0.08 + rand() * 0.16,
        group: Math.floor(rand() * 3),
        delay: rand(),
        speed: 0.85 + rand() * 0.3,
        spin: (rand() - 0.5) * 1.6,
      });
    }
  }
  return { img: c, W, H, petals };
}

// teen tirchhe orbit, jaise reel mein ek doosre ko kaat-te chhalle
const ORBITS = [
  { tx: 1.18, tz: -0.32, off: 0 },
  { tx: 1.22, tz: 0.48, off: 2.1 },
  { tx: 0.95, tz: 0.06, off: 4.2 },
];

// orbit ka ghoomna: shuru mein aahista, simat-te waqt thora tez, phir dheema
function orbitAngle(t) {
  const x = Math.max(0, t - TL.lift);
  const base = x <= 1 ? 0.45 * x * x : 0.45 + 0.9 * (x - 1);
  return base + 2.6 * smoother(clamp01((t - TL.collapse + 0.2) / 2.8));
}

function project(r, ang, orb) {
  const x = r * Math.cos(ang);
  const y0 = r * Math.sin(ang);
  const y = y0 * Math.cos(orb.tx);
  const z = y0 * Math.sin(orb.tx);
  const c = Math.cos(orb.tz);
  const s = Math.sin(orb.tz);
  return { x: x * c - y * s, y: x * s + y * c, z };
}

// getProgress(): 0 (hero ke shuru mein) se 1 (poora scroll) tak
export default function HeroMorph({ className, onScene, getProgress }) {
  const canvasRef = useRef(null);
  const sceneCb = useRef(onScene);
  const progressFn = useRef(getProgress);
  sceneCb.current = onScene;
  progressFn.current = getProgress;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let bloom = null;
    let bottle = null;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let scene = -1;
    let alive = true;
    let t = 0;    // animation ka maujooda marhala (scroll ke peeche narmi se chalta hai)
    let idle = 0; // asal waqt: halki saans aur ghoomne ke liye

    const load = (src) =>
      new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      });

    Promise.all([load(BLOOM_SRC), load(BOTTLE_SRC)]).then(([a, b]) => {
      if (!alive) return;
      bloom = buildPetals(a);
      const f = feather(b);
      bottle = { img: f.c, W: f.W, H: f.H };
    });

    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);

    // ---------- drawing ----------

    const view = (set) => ({
      s: Math.min(canvas.width / set.W, canvas.height / set.H),
      cx: canvas.width / 2,
      cy: canvas.height / 2,
    });

    const clear = (amount) => {
      if (amount >= 1) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      // purani frame halki si reh jati hai: ghoomte petals ke peeche narm lakeer
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = `rgba(0,0,0,${amount})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
    };

    const drawWhole = (set, alpha, scale = 1, dy = 0) => {
      if (alpha <= 0.001) return;
      const { s, cx, cy } = view(set);
      const w = set.W * s * scale;
      const h = set.H * s * scale;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(set.img, cx - w / 2, cy - h / 2 + dy * s, w, h);
      ctx.globalAlpha = 1;
    };

    const drawPetals = (t) => {
      const { s, cx, cy } = view(bloom);
      const R = bloom.H * 0.36;
      const ang = orbitAngle(t) + idle * IDLE_SPIN;
      const e2 = smoother(clamp01((t - TL.collapse) / (TL.bottleIn + 0.6 - TL.collapse)));
      const fadeInside = 1 - smooth(clamp01((t - TL.inside) / (TL.clear - TL.inside)));
      const glow = 0.25 * smooth(clamp01((t - TL.lift) / 2)) + 0.55 * Math.sin(Math.PI * clamp01((t - TL.collapse) / 3.2));
      const centerY = lerp(0, bloom.H * 0.07, e2); // bottle ke body ki taraf

      for (const p of bloom.petals) {
        const e1 = smoother(clamp01((t - TL.lift - p.delay * 0.7) / 2.0));
        if (e1 <= 0) continue;
        const orb = ORBITS[p.group];
        const r = R * lerp(p.ring, p.inner, e2);
        const pos = project(r, p.phase + ang * p.speed, orb);
        const depth = clamp01((pos.z / R + 1) / 2); // 0 = peeche, 1 = aage

        const x = lerp(p.hx, pos.x, e1);
        const y = lerp(p.hy, pos.y + centerY, e1);
        const persp = lerp(1, 0.82 + 0.36 * depth, e1);
        const size = lerp(1, 0.78, e1) * lerp(1, 0.7, e2) * persp * s;
        const rot = e1 * p.spin + ang * 0.15;
        const alpha = lerp(1, 0.55 + 0.45 * depth, e1) * fadeInside;
        if (alpha <= 0.01) continue;

        const c = Math.cos(rot) * size;
        const sn = Math.sin(rot) * size;
        ctx.setTransform(c, sn, -sn, c, cx + x * s, cy + y * s);
        ctx.globalAlpha = alpha;
        ctx.drawImage(p.canvas, -PATCH_R, -PATCH_R);
        if (glow > 0.02) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = alpha * glow * (0.5 + 0.5 * depth);
          ctx.drawImage(p.canvas, -PATCH_R, -PATCH_R);
          ctx.globalCompositeOperation = "source-over";
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    };

    // sunehri roshni ki patli lakeerein jo orbit par ghoomti hain
    const drawRibbons = (t) => {
      const env = smooth(clamp01((t - TL.lift - 0.5) / 1.2)) * (1 - smooth(clamp01((t - TL.bottleIn) / 1.2)));
      if (env <= 0.01) return;
      const { s, cx, cy } = view(bloom);
      const R = bloom.H * 0.36;
      const e2 = smoother(clamp01((t - TL.collapse) / (TL.bottleIn + 0.6 - TL.collapse)));
      const ang = orbitAngle(t) + idle * IDLE_SPIN;
      const centerY = lerp(0, bloom.H * 0.07, e2);
      const SEG = 70;
      const span = Math.PI * 1.5;

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ORBITS.forEach((orb, k) => {
        const r = R * lerp(0.98 + k * 0.06, 0.12 + k * 0.03, e2);
        const head = ang * 1.15 + orb.off;
        let prev = null;
        for (let i = 0; i <= SEG; i++) {
          const f = i / SEG;
          const pt = project(r, head - span + f * span, orb);
          const X = cx + pt.x * s;
          const Y = cy + (pt.y + centerY) * s;
          if (prev) {
            const depth = clamp01((pt.z / r + 1) / 2);
            const a = env * f * f * (0.45 + 0.55 * depth);
            ctx.strokeStyle = `rgba(255,205,140,${a * 0.22})`;
            ctx.lineWidth = 6 * dpr;
            ctx.beginPath();
            ctx.moveTo(prev.X, prev.Y);
            ctx.lineTo(X, Y);
            ctx.stroke();
            ctx.strokeStyle = `rgba(255,236,200,${a * 0.9})`;
            ctx.lineWidth = 1.4 * dpr;
            ctx.stroke();
          }
          prev = { X, Y };
        }
      });
      ctx.globalCompositeOperation = "source-over";
    };

    const drawBurst = (t) => {
      const k = Math.exp(-Math.pow((t - TL.burst) / 0.55, 2));
      if (k < 0.01) return;
      const { s, cx, cy } = view(bloom);
      const y = cy + bloom.H * 0.07 * s;
      const rad = Math.min(canvas.width, canvas.height) * (0.1 + 0.12 * k);
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(cx, y, 0, cx, y, rad);
      g.addColorStop(0, `rgba(255,240,205,${0.85 * k})`);
      g.addColorStop(0.35, `rgba(255,190,110,${0.4 * k})`);
      g.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    };

    const render = (t) => {
      const breath = 1 + 0.012 * Math.sin(idle * 1.1);

      if (reduced) {
        clear(1);
        const p = smooth(clamp01((t - TL.lift) / (TL.clear - TL.lift)));
        drawWhole(bloom, 1 - p);
        drawWhole(bottle, p);
        return;
      }

      if (t < TL.lift) {
        clear(1);
        drawWhole(bloom, 1, breath);
      } else if (t < TL.clear - 0.01) {
        clear(t < TL.bottleIn + 0.8 ? 0.42 : 1);
        // bottle neeche se halki si upar aati hui ubharti hai
        const b = smoother(clamp01((t - TL.bottleIn) / 1.8));
        drawWhole(bottle, b, lerp(0.9, 1, easeOut(b)), lerp(30, 0, easeOut(b)));
        drawRibbons(t);
        drawPetals(t);
        // shuru mein poori tasveer dheere dheere ghulti hai
        drawWhole(bloom, 1 - smooth(clamp01((t - TL.lift) / 1.3)), 1);
        drawBurst(t);
      } else {
        clear(1);
        drawWhole(bottle, 1, breath);
      }
    };

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      raf = requestAnimationFrame(frame);
      if (!visible || !bloom || !bottle) return;

      idle += dt;
      const target = clamp01(progressFn.current?.() ?? 0) * TL.clear;
      t = reduced ? target : t + (target - t) * (1 - Math.exp(-dt * FOLLOW));
      if (Math.abs(target - t) < 0.001) t = target;
      render(t);

      const next = t >= BOTTLE_AT ? 1 : 0;
      if (next !== scene) {
        scene = next;
        sceneCb.current?.(next);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}
