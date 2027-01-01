<script lang="ts">
  import { onDestroy } from "svelte";
  import backImg from "../assets/logo/back.webp";
  import frontImg from "../assets/logo/front.webp";
  import paper1Img from "../assets/logo/paper1.webp";
  import paper2Img from "../assets/logo/paper2.webp";

  let { size = 28, interactive = true }: { size?: number; interactive?: boolean } = $props();

  export function animate() {
    trigger(true);
  }

  let p1 = $state({ x: 0, y: 0, r: 0 });
  let p2 = $state({ x: 0, y: 0, r: 0 });
  let frontY = $state(0);
  let frontScaleY = $state(1);

  let raf = 0;

  interface SheetBody {
    delay: number;
    launched: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    vr: number;
    bounces: number;
    initVx: number;
    initVy: number;
    initVr: number;
    flutterPhase: number;
  }

  function trigger(force = false) {
    if (!force && !interactive) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    cancelAnimationFrame(raf);

    // Two paper rigid bodies with ballistic gravity, air-flutter drag, and soft pocket landing (~0.75s)
    const GRAVITY = 490;
    const sheets: [SheetBody, SheetBody] = [
      {
        delay: 0,
        launched: false,
        x: p1.x,
        y: p1.y,
        vx: 0,
        vy: 0,
        r: p1.r,
        vr: 0,
        bounces: 0,
        initVx: -19,
        initVy: -158,
        initVr: -54,
        flutterPhase: 0,
      },
      {
        delay: 0.045,
        launched: false,
        x: p2.x,
        y: p2.y,
        vx: 0,
        vy: 0,
        r: p2.r,
        vr: 0,
        bounces: 0,
        initVx: 22,
        initVy: -136,
        initVr: 48,
        flutterPhase: 2.1,
      },
    ];

    // Subtle pocket squeeze kick when papers launch
    let fy = 3.2;
    let vfy = 18;
    let fsq = -0.06;
    let vfsq = 0;

    let elapsed = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.025, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      let anyActive = false;

      for (const s of sheets) {
        if (!s.launched) {
          if (elapsed >= s.delay) {
            s.launched = true;
            s.vx = s.initVx;
            s.vy = s.initVy;
            s.vr = s.initVr;
          } else {
            anyActive = true;
            continue;
          }
        }

        // Gravity pulls paper down; aerodynamic flutter gently rocks it while descending
        const falling = s.vy > 0 && s.y < -1;
        const dragY = falling ? 1.85 : 0.7;
        s.vy += (GRAVITY - dragY * s.vy) * dt;
        s.y += s.vy * dt;

        // Gentle restoring pull back into folder slot horizontally & rotationally
        const flutter = falling ? Math.sin(elapsed * 22 + s.flutterPhase) * 28 : 0;
        const ax = -26 * s.x - 5.2 * s.vx + flutter;
        s.vx += ax * dt;
        s.x += s.vx * dt;

        const ar = -34 * s.r - 6.0 * s.vr + flutter * 0.45;
        s.vr += ar * dt;
        s.r += s.vr * dt;

        // Cushioned pocket floor at y = 0 with one tiny natural settle bounce
        if (s.y >= 0) {
          s.y = 0;
          if (s.bounces < 1 && Math.abs(s.vy) > 22) {
            s.vy = -s.vy * 0.22;
            s.bounces++;
            // Tiny sympathy dip on folder pocket as papers settle back in
            vfy += 14;
          } else {
            s.vy = 0;
          }
        }

        const moving =
          Math.abs(s.y) > 0.08 ||
          Math.abs(s.vy) > 0.8 ||
          Math.abs(s.x) > 0.08 ||
          Math.abs(s.r) > 0.15;
        if (moving) anyActive = true;
      }

      // Damped spring on front pocket
      const afy = -320 * fy - 24 * vfy;
      vfy += afy * dt;
      fy += vfy * dt;

      const afsq = -340 * fsq - 24 * vfsq;
      vfsq += afsq * dt;
      fsq += vfsq * dt;

      if (Math.abs(fy) > 0.05 || Math.abs(vfy) > 0.6 || Math.abs(fsq) > 0.003) {
        anyActive = true;
      }

      p1 = { x: sheets[0].x, y: sheets[0].y, r: sheets[0].r };
      p2 = { x: sheets[1].x, y: sheets[1].y, r: sheets[1].r };
      frontY = fy;
      frontScaleY = Math.max(0.9, 1 + fsq);

      if (!anyActive || elapsed > 1.8) {
        p1 = { x: 0, y: 0, r: 0 };
        p2 = { x: 0, y: 0, r: 0 };
        frontY = 0;
        frontScaleY = 1;
        raf = 0;
        return;
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
  }

  onDestroy(() => cancelAnimationFrame(raf));
</script>

{#snippet layers()}
  <img class="layer" src={backImg} alt="" draggable="false" />
  <img
    class="layer paper"
    src={paper1Img}
    alt=""
    draggable="false"
    style:transform={`translate(${p1.x.toFixed(2)}%, ${p1.y.toFixed(2)}%) rotate(${p1.r.toFixed(2)}deg)`}
  />
  <img
    class="layer paper"
    src={paper2Img}
    alt=""
    draggable="false"
    style:transform={`translate(${p2.x.toFixed(2)}%, ${p2.y.toFixed(2)}%) rotate(${p2.r.toFixed(2)}deg)`}
  />
  <img
    class="layer front"
    src={frontImg}
    alt=""
    draggable="false"
    style:transform={`translateY(${frontY.toFixed(2)}%) scaleY(${frontScaleY.toFixed(4)})`}
  />
{/snippet}

{#if interactive}
  <button
    type="button"
    class="files-logo interactive"
    style:width={`${size}px`}
    style:height={`${size}px`}
    aria-label="Animate Files logo"
    onclick={(e) => {
      e.stopPropagation();
      trigger();
    }}
  >
    {@render layers()}
  </button>
{:else}
  <span class="files-logo" style:width={`${size}px`} style:height={`${size}px`} aria-hidden="true">
    {@render layers()}
  </span>
{/if}

<style>
  .files-logo,
  .files-logo:hover,
  .files-logo:active {
    position: relative;
    display: inline-block;
    flex-shrink: 0;
    min-height: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    background: transparent;
    overflow: visible;
    user-select: none;
  }

  .files-logo.interactive {
    cursor: pointer;
  }

  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    will-change: transform;
  }

  .paper {
    transform-origin: 50% 62%;
  }

  .front {
    transform-origin: 50% 78%;
  }
</style>
