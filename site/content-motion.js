const contentTargets = [
  ".home-main .hero-copy > :not(h1)",
  ".home-main .hero-portrait",
  ".home-main section > h2",
  ".home-main .section-more",
  "body > .hero > .container > *",
  "main.container > section:not([class]) > *",
  ".project-list > .project-item-link",
  ".cv-section > *",
  ".news-page-heading > *",
  ".news-item",
  ".pub-heading",
  ".pub-featured > h2",
  ".pub-featured-card",
  ".pub-bibliography > h2",
  ".pub-filter-row",
  ".pub-year",
  ".pub-list > .pub-item"
].join(", ");

export function animateSiteContent(gsap) {
  const shown = new WeakSet();
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", (context) => {
    const reveal = (targets) => {
      gsap.fromTo(targets, { y: 24, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: "power3.out",
        stagger: 0.08,
        clearProps: "opacity,transform"
      });
    };

    const viewport = new IntersectionObserver((entries) => {
      const targets = [];
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        viewport.unobserve(target);
        shown.add(target);
        if (!target.contains(document.activeElement)) targets.push(target);
      }
      if (targets.length) context.add(() => reveal(targets));
    }, { rootMargin: `0px 0px -${Math.round(window.innerHeight * 0.1)}px 0px` });

    const observe = (element) => {
      if (!shown.has(element)) viewport.observe(element);
    };
    const visitTargets = (node, visit) => {
      if (!(node instanceof Element)) return;
      if (node.matches(contentTargets)) visit(node);
      node.querySelectorAll(contentTargets).forEach(visit);
    };

    const updates = new MutationObserver((records) => {
      for (const { addedNodes, removedNodes } of records) {
        removedNodes.forEach((node) => visitTargets(node, (element) => viewport.unobserve(element)));
        addedNodes.forEach((node) => visitTargets(node, observe));
      }
    });

    document.querySelectorAll("main, body > .hero").forEach((region) => {
      visitTargets(region, observe);
      updates.observe(region, { childList: true, subtree: true });
    });

    return () => {
      updates.disconnect();
      viewport.disconnect();
    };
  });
}
