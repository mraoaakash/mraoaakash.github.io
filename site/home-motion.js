const drawHeroName = (gsap, heading) => {
  const name = heading.querySelector(".hero-name");
  if (name.getClientRects().length > 1) return;
  const baseline = document.createElement("span");
  baseline.className = "hero-name-baseline";
  baseline.setAttribute("aria-hidden", "true");

  const createSvg = (tag, attributes = {}) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  };

  const svg = createSvg("svg", { class: "hero-name-outline", "aria-hidden": "true" });
  const stroke = createSvg("text", {
    fill: "none",
    stroke: "var(--accent)",
    "stroke-width": 1.4,
    "stroke-linejoin": "round"
  });
  const fill = createSvg("text", { fill: "currentColor", "clip-path": "url(#hero-name-wipe)" });
  const wipe = createSvg("clipPath", { id: "hero-name-wipe" });
  const wipeRect = createSvg("rect");
  wipe.append(wipeRect);
  const letters = Array.from(name.textContent, (letter) => {
    const span = createSvg("tspan");
    span.textContent = letter;
    return span;
  });
  stroke.append(...letters);
  fill.textContent = name.textContent;
  svg.append(wipe, stroke, fill);
  heading.append(baseline, svg);

  const showName = () => {
    heading.classList.remove("is-drawing-name");
    baseline.remove();
    svg.remove();
  };

  const y = baseline.getBoundingClientRect().top - heading.getBoundingClientRect().top;
  stroke.setAttribute("y", y);
  fill.setAttribute("y", y);
  const { x, y: top, width, height } = stroke.getBBox();
  if (!width) {
    showName();
    return;
  }

  const dash = Math.max(200, parseFloat(getComputedStyle(heading).fontSize) * 7);
  gsap.set(letters, { strokeDasharray: dash, strokeDashoffset: dash });
  gsap.set(wipeRect, { attr: { x: x - 2, y: top - 2, width: 0, height: height + 4 } });
  heading.classList.add("is-drawing-name");
  const timeline = gsap.timeline({ onComplete: showName })
    .to(letters, { strokeDashoffset: 0, duration: 1.6, stagger: 0.05, ease: "power2.out" }, 0)
    .to(wipeRect, { attr: { width: width + 4 }, duration: 0.8, ease: "power2.inOut" }, 1.8);

  return () => {
    timeline.kill();
    showName();
  };
};

Promise.all([gsapReady, window.siteConfigPromise.catch(() => {})]).then(([gsap]) => {
  if (!gsap) return;

  const motion = gsap.matchMedia();
  let started = false;
  motion.add("(prefers-reduced-motion: no-preference)", () => {
    const hero = document.querySelector(".hero-layout");
    if (!started && hero.getBoundingClientRect().bottom > 0) {
      const cleanup = drawHeroName(gsap, hero.querySelector("h1"));
      started = Boolean(cleanup);
      return cleanup;
    }
  });
});
