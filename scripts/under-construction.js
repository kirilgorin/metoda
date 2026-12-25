(() => {
  const button = document.querySelector(".exit-play");
  const player = document.getElementById("exit-audio");
  const note = document.getElementById("exit-recording-note");
  if (!button || !player || !note) return;

  button.addEventListener("click", async () => {
    note.hidden = false;
    if (!player.paused) {
      player.pause();
      return;
    }
    try {
      await player.play();
    } catch (error) {
      if (error.name !== "AbortError") console.error(error);
    }
  });
  for (const event of ["playing", "pause", "ended", "error"]) {
    player.addEventListener(event, () => {
      button.setAttribute("aria-pressed", String(!player.paused && !player.ended && !player.error));
    });
  }
})();
