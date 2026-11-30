import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import HeroMorph from "./HeroMorph";
import "./Hero.css";

const SCENES = [
  { id: "bloom", label: "The Bloom" },
  { id: "bottle", label: "The Fragrance" },
];

const ease = [0.22, 1, 0.36, 1];
const rise = (d = 0) => ({
  initial: { y: 50, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  transition: { duration: 1, delay: d, ease },
});

export default function Hero() {
  const pinRef = useRef(null);
  const [active, setActive] = useState(0);

  // hero kitna scroll ho chuka hai: 0 = shuru, 1 = animation poori (bottle)
  const getProgress = useCallback(() => {
    const el = pinRef.current;
    if (!el) return 0;
    const range = el.offsetHeight - window.innerHeight;
    return range > 0 ? -el.getBoundingClientRect().top / range : 0;
  }, []);

  // bars click: phool (shuru) ya bottle (aakhir) tak scroll
  const goTo = (i) => {
    const el = pinRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const y = top + i * (el.offsetHeight - window.innerHeight);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 2.4 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  return (
    <div className="hero-pin" ref={pinRef}>
    <section className="hero" id="top">
      <div className="hero__glow" />

      <div className="hero__copy">
        <motion.h1 {...rise(0.2)}>
          Nature In
          <br />
          Perfect Balance.
        </motion.h1>

        <motion.p {...rise(0.4)}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod
          tempor incididunt ut labore et dolore magna aliqua.
        </motion.p>

        <motion.a
          {...rise(0.6)}
          href="#notes"
          className="hero__button"
          onClick={(e) => {
            e.preventDefault();
            window.__lenis?.scrollTo("#notes");
          }}
        >
          Explore the notes <span aria-hidden>→</span>
        </motion.a>
      </div>

      <div className="hero__visual">
        <div className="hero__visual-glow" />
        <HeroMorph className="hero__canvas" onScene={setActive} getProgress={getProgress} />
      </div>

      <aside className="hero__rail" aria-hidden>
        <span className="rail__text">{SCENES[active].label}</span>
        <span className="rail__num">0{active + 1}</span>
        <span className="rail__text rail__text--dim">Scenes</span>
      </aside>

      <div className="hero__bars" role="tablist" aria-label="Hero scenes">
        {SCENES.map((s, i) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={active === i}
            aria-label={s.label}
            className={`bar ${active === i ? "is-active" : ""}`}
            onClick={() => goTo(i)}
          >
            <i />
          </button>
        ))}
      </div>
    </section>
    </div>
  );
}
