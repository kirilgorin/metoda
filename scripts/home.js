(() => {
  const branchPaths = document.querySelector("#branch-paths");
  const branchLinks = document.querySelector("#branch-links");

  function scaledPathData(data) {
    return data.replace(/([ML])\s*(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g, (_, command, x, y) =>
      `${command} ${(Number(x) * 100).toFixed(3)} ${(Number(y) * 80).toFixed(3)}`
    );
  }

  function extendLabelPath(data, extendBy) {
    const points = [...data.matchAll(/[ML]\s*(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g)];
    if (points.length < 2) return data;
    const end = points.at(-1);
    const beforeEnd = points.at(-2);
    const dx = Number(end[1]) - Number(beforeEnd[1]);
    const dy = Number(end[2]) - Number(beforeEnd[2]);
    const length = Math.hypot(dx, dy);
    if (!length) return data;
    return `${data} L ${(Number(end[1]) + dx / length * extendBy).toFixed(4)} ${(Number(end[2]) + dy / length * extendBy).toFixed(4)}`;
  }

  function flattenTree(node, parent = "") {
    if (!node) return [];
    const trail = parent ? `${parent} › ${node.text}` : node.text;
    return [
      { ...node, trail },
      ...(node.children ?? []).flatMap((child) => flattenTree(child, trail)),
    ];
  }

  function attachMetodaDownload(trigger, label) {
    const download = document.querySelector("#metoda-download");
    if (!download) return;
    let pinned = false;

    trigger.setAttribute("role", "button");
    trigger.setAttribute("tabindex", "0");
    trigger.setAttribute("aria-controls", download.id);
    trigger.setAttribute("aria-expanded", "false");

    function position() {
      const bounds = download.getBoundingClientRect();
      const screen = download.closest("main");
      const width = screen.clientWidth;
      const height = screen.clientHeight;
      const gap = parseFloat(getComputedStyle(download, "::after").borderTopWidth) || 0;
      // Same centered 5:4 cover and reference marks as the local preview.
      const coverScale = Math.max(height, width * .8) / 659;
      const halfGuide = parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.125;
      const x = width / 2 - 105 * coverScale - halfGuide - bounds.width / 2 - 2.8 * gap;
      const y = height / 2 - 81.5 * coverScale - bounds.height / 2 + .02 * gap;
      download.style.left = `${Math.max(gap, Math.min(x, width - bounds.width - gap))}px`;
      download.style.top = `${Math.max(gap, Math.min(y, height - bounds.height - gap))}px`;
    }

    function show() {
      download.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      position();
    }

    function hide() {
      pinned = false;
      download.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }

    function hideOnExit() {
      if (!download.hidden && !pinned && document.activeElement !== download) hide();
    }

    function hoverBridge() {
      const area = label.getBoundingClientRect();
      const badge = download.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(download, "::after").borderTopWidth) || 0;
      const left = Math.min(area.left, badge.left - pad);
      const from = (area.left + area.right) / 2;
      const to = (badge.left + badge.right) / 2;
      const right = Math.max(from, badge.right + pad);
      function boundsAt(x) {
        const t = from === to ? .5 : Math.min(1, Math.max(0, (x - from) / (to - from)));
        const allowance = pad * (.5 + .5 * t);
        return [
          area.top * (1 - t) + badge.top * t - allowance,
          area.bottom * (1 - t) + badge.bottom * t + allowance,
        ];
      }
      return {left, right, from, to, boundsAt};
    }

    function withinHoverBridge(x, y) {
      // Watching coordinates (not an overlay) leaves nearby links clickable.
      const {left, right, boundsAt} = hoverBridge();
      if (x < left || x > right) return false;
      const [top, bottom] = boundsAt(x);
      return y >= top && y <= bottom;
    }

    // The local preview draws the exact hit region without changing hit testing.
    download.getHoverBridge = hoverBridge;

    trigger.addEventListener("pointerenter", event => { if (event.pointerType !== "touch") show(); });
    document.addEventListener("pointermove", event => {
      if (download.hidden || event.pointerType === "touch") return;
      if (trigger.contains(event.target) || download.contains(event.target) ||
          withinHoverBridge(event.clientX, event.clientY)) return;
      hideOnExit();
    });
    document.addEventListener("pointerout", event => { if (!event.relatedTarget) hideOnExit(); });
    trigger.addEventListener("focus", show);
    trigger.addEventListener("blur", event => {
      if (event.relatedTarget !== download) hideOnExit();
    });
    download.addEventListener("blur", hide);
    trigger.addEventListener("click", () => {
      if (pinned) hide();
      else { pinned = true; show(); }
    });
    trigger.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      show();
      download.focus();
    });
    document.addEventListener("pointerdown", event => {
      if (!trigger.contains(event.target) && !download.contains(event.target)) hide();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || download.hidden) return;
      if (document.activeElement === download) trigger.focus();
      hide();
    });
    window.addEventListener("resize", () => { if (!download.hidden) position(); });
  }

  function renderBranches(data, { interactive = true } = {}) {
    if (!branchPaths || !branchLinks) return;
    try {
      if (!data) throw new Error("Branch data unavailable");
      const pathById = new Map(data.paths.map((path) => [path.id, path]));
      branchPaths.replaceChildren();
      branchLinks.replaceChildren();

      const pageRoutes = new Map([
        ["branch-3", "./help-center/"],
        ["branch-8", "./commonplace-book/"],
        ["branch-2", "./exit/"],
      ]);

      for (const item of flattenTree(data.contentTree)) {
        const source = pathById.get(item.branch);
        if (!source) continue;
        const isHelpCenter = item.text.replace(/\s+/g, "").toLowerCase() === "helpcenter";
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.id = `${item.branch}-curve`;
        const curve = source.d.replace(/ L 0\.5615 0\.3198 L 0\.5670 0\.3182$/, "");
        // A little extra track keeps the final glyph on the curve even on hover.
        const extraTrack = isHelpCenter ? 3.5 : ["branch-6", "branch-8"].includes(item.branch) ? 0.06 : 0;
        const labelPathData = extraTrack ? extendLabelPath(curve, extraTrack) : curve;
        path.setAttribute("d", scaledPathData(labelPathData));
        branchPaths.append(path);

        const pageRoute = pageRoutes.get(item.branch);
        const isMetoda = item.branch === "branch-1";
        const clickable = !isMetoda && (pageRoute || !item.labelOnly);
        const link = document.createElementNS("http://www.w3.org/2000/svg", clickable ? "a" : "g");
        link.classList.add("text-branch");
        link.dataset.branch = item.branch;
        if (isHelpCenter) {
          link.classList.add("text-branch--help-center");
        }
        const branchHref = pageRoute ?? (item.text.toLowerCase() === "guestbook"
          ? "https://neocities.org/site/metoda"
          : `#${item.text}`);
        if (clickable) link.setAttribute("href", branchHref);
        link.setAttribute("aria-label", item.trail);
        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.classList.add("text-branch__label");
        if (Number.isFinite(source.textScale)) text.style.setProperty("--branch-scale", source.textScale);
        const textPath = document.createElementNS("http://www.w3.org/2000/svg", "textPath");
        textPath.setAttribute("href", `#${path.id}`);
        textPath.textContent = item.text;
        text.append(textPath);
        link.append(text);

        if (interactive) {
          link.addEventListener("pointerenter", () => link.classList.add("is-grown"));
          link.addEventListener("pointerleave", () => link.classList.remove("is-grown"));
          link.addEventListener("focus", () => link.classList.add("is-grown"));
          link.addEventListener("blur", () => link.classList.remove("is-grown"));
        }
        branchLinks.append(link);
        if (interactive && isMetoda) attachMetodaDownload(link, text);
      }
    } catch (error) {
      console.error("Не удалось загрузить ветви текста:", error);
    }
  }

  function makeFooterDraggable(image) {
    const node = image.closest("a") || image;
    node.classList.add("footer-draggable");
    node.draggable = image.draggable = false;
    let x = 0, y = 0, drag = null, suppressClick = false;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    node.addEventListener("pointerdown", event => {
      if (event.button !== 0 || !event.isPrimary) return;
      suppressClick = false;
      const rect = node.getBoundingClientRect();
      const root = document.documentElement;
      drag = {
        id: event.pointerId, startX: event.clientX + window.scrollX,
        startY: event.clientY + window.scrollY, x, y, moved: false,
        left: rect.left + window.scrollX - x, top: rect.top + window.scrollY - y,
        maxX: root.scrollWidth - rect.width, maxY: root.scrollHeight - rect.height
      };
      node.setPointerCapture(event.pointerId);
    });
    node.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX + window.scrollX - drag.startX;
      const dy = event.clientY + window.scrollY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      node.classList.add("is-dragging", "is-displaced");
      x = clamp(drag.left + drag.x + dx, 0, drag.maxX) - drag.left;
      y = clamp(drag.top + drag.y + dy, 0, drag.maxY) - drag.top;
      node.style.translate = `${x}px ${y}px`;
      event.preventDefault();
    });
    function finish(event) {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved;
      drag = null;
      node.classList.remove("is-dragging");
    }
    node.addEventListener("pointerup", finish);
    node.addEventListener("pointercancel", finish);
    node.addEventListener("lostpointercapture", finish);
    node.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    });
  }

  const footerLayout = document.querySelector(".home-footer .footer-layout");
  if (footerLayout) {
    for (const image of footerLayout.querySelectorAll('img[alt="brain-tabs"], img[alt="larisa\'s-army"]')) {
      makeFooterDraggable(image);
    }
    let lastWidth = 0;
    function centerFooterLinks() {
      const available = document.documentElement.clientWidth;
      if (available === lastWidth) return;
      lastWidth = available;
      const rect = footerLayout.getBoundingClientRect();
      const center = rect.left + window.scrollX + rect.width * (611 / 960);
      window.scrollTo({left: Math.max(0, center - available / 2), top: window.scrollY, behavior: "instant"});
    }
    centerFooterLinks();
    window.addEventListener("resize", centerFooterLinks);
  }

  window.renderMetodaBranches = renderBranches;
  renderBranches(window.METODA_BRANCH_DATA);
})();
