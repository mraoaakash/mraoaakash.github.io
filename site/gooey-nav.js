export function mountGooeyNav(gsap, menu) {
  const motion = gsap.matchMedia();
  motion.add("(min-width: 721px) and (prefers-reduced-motion: no-preference)", () => {
    const frame = menu.parentElement;
    const current = menu.querySelector("[aria-current]");
    const filter = document.createElement("div");
    filter.className = "gooey-nav-filter";
    filter.setAttribute("aria-hidden", "true");
    filter.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg">
        <filter id="gooey-nav-filter" x="-30%" y="-160%" width="160%" height="420%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
        </filter>
      </svg>`;
    const effect = document.createElement("div");
    effect.className = "gooey-nav-effect";
    effect.setAttribute("aria-hidden", "true");
    const pill = document.createElement("span");
    pill.className = "gooey-nav-pill";
    const drops = Array.from({ length: 8 }, () => {
      const drop = document.createElement("span");
      drop.className = "gooey-nav-drop";
      return drop;
    });

    effect.append(pill, ...drops);
    frame.append(filter, effect);
    frame.classList.add("has-gooey-nav");
    gsap.set(drops, { opacity: 0 });

    let selected;
    let animation;
    const place = (link, animate = true) => {
      if (link === selected && animate) return;
      animation?.kill();
      gsap.set(drops, { opacity: 0 });
      const previous = selected;
      selected = link;
      if (!link) {
        gsap.set(pill, { opacity: 0 });
        return;
      }

      const bounds = effect.getBoundingClientRect();
      const target = link.getBoundingClientRect();
      const from = pill.getBoundingClientRect();
      const x = target.left - bounds.left + 1;
      const y = target.top - bounds.top + 1;
      const size = { x, y, width: target.width - 2, height: target.height - 2, opacity: 1 };
      if (!animate || !previous) {
        gsap.set(pill, size);
        return;
      }

      const startX = from.left - bounds.left + from.width / 2 - 6;
      const startY = from.top - bounds.top + from.height / 2 - 6;
      const endX = x + size.width / 2 - 6;
      const endY = y + size.height / 2 - 6;
      animation = gsap.timeline().to(pill, { ...size, duration: 0.45, ease: "power3.inOut" }, 0);
      drops.forEach((drop, index) => {
        const arc = (index % 2 ? -1 : 1) * (9 + index * 1.6);
        animation
          .set(drop, { x: startX, y: startY, scale: 0.9, opacity: 1 }, index * 0.014)
          .to(drop, { x: (startX + endX) / 2, y: startY + arc, duration: 0.19 }, "<")
          .to(drop, { x: endX, y: endY, scale: 0.45, opacity: 0, duration: 0.27 }, ">");
      });
    };

    const events = new AbortController();
    const { signal } = events;
    menu.addEventListener("pointerover", (event) => {
      const link = event.target.closest("a");
      if (link && event.pointerType === "mouse") place(link);
    }, { signal });
    menu.addEventListener("pointerleave", () => {
      place(menu.querySelector(":focus-visible") ?? current);
    }, { signal });
    menu.addEventListener("focusin", (event) => {
      if (event.target.matches("a:focus-visible")) place(event.target);
    }, { signal });
    menu.addEventListener("focusout", (event) => {
      if (!menu.contains(event.relatedTarget)) place(current);
    }, { signal });

    place(current, false);
    const resize = new ResizeObserver(() => place(selected, false));
    resize.observe(menu);
    return () => {
      events.abort();
      resize.disconnect();
      animation?.kill();
      frame.classList.remove("has-gooey-nav");
      filter.remove();
      effect.remove();
    };
  });
}
