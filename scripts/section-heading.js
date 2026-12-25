(() => {
  const title = document.querySelector(".under-construction main > h1");
  if (!title) return;
  let label = title.querySelector(":scope > span");
  if (!label) {
    label = document.createElement("span");
    label.append(...title.childNodes);
    title.append(label);
  }

  function fit() {
    label.style.fontSize = "";
    const style = getComputedStyle(title);
    const available = title.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const natural = label.getBoundingClientRect().width;
    if (available > 0 && natural > available) {
      label.style.fontSize = (99.5 * available / natural) + "%";
    }
  }

  new ResizeObserver(fit).observe(title);
  document.fonts.ready.then(fit);
  fit();
})();
