"use client";

import { useEffect, useRef } from "react";

const particleOptions = {
  particles: {
    number: { value: 32, density: { enable: true, value_area: 400 } },
    color: { value: ["#fbd376", "#ffe19d"] },
    shape: { type: "circle" },
    opacity: { value: 0.8, anim: { enable: true, speed: 0.4, opacity_min: 0.35 } },
    size: { value: 3.5, random: true },
    line_linked: { enable: false },
    move: { enable: true, speed: 0.65, direction: "top", random: true, out_mode: "out" },
  },
  interactivity: {
    events: { onhover: { enable: false }, onclick: { enable: false }, resize: false },
  },
  retina_detect: true,
};

type ParticleInstance = {
  pJS: { canvas: { el: HTMLCanvasElement }; fn: { drawAnimFrame: number } };
};

type ParticleWindow = Window & {
  particlesJS?: (id: string, options: typeof particleOptions) => void;
  pJSDom?: ParticleInstance[];
};

export function BannerParticles() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const particleWindow = window as ParticleWindow;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let resizeObserver: ResizeObserver | undefined;

    function stop() {
      const instances = particleWindow.pJSDom;
      const index = instances?.findIndex(({ pJS }) => pJS.canvas.el.parentElement === container) ?? -1;
      if (instances && index >= 0) {
        const [{ pJS }] = instances.splice(index, 1);
        window.cancelAnimationFrame(pJS.fn.drawAnimFrame);
        pJS.canvas.el.remove();
      }
      container.removeAttribute("data-particles-active");
    }

    function redraw() {
      if (disposed || motion.matches || !particleWindow.particlesJS) return;
      stop();
      if (container.clientWidth === 0 || container.clientHeight === 0) return;
      particleWindow.particlesJS(container.id, particleOptions);
      container.setAttribute("data-particles-active", "");
    }

    function updateMotion() {
      if (motion.matches) {
        resizeObserver?.disconnect();
        stop();
        return;
      }

      void import("particles.js").then(() => {
        if (disposed || motion.matches) return;
        redraw();
        if ("ResizeObserver" in window && !resizeObserver) {
          resizeObserver = new ResizeObserver(redraw);
        }
        resizeObserver?.observe(container);
      }).catch(() => stop());
    }

    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => {
      disposed = true;
      motion.removeEventListener("change", updateMotion);
      resizeObserver?.disconnect();
      stop();
    };
  }, []);

  return <div ref={containerRef} id="prep-banner-particles" className="prep-banner-particles" aria-hidden="true" />;
}
