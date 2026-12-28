// Banner: minik ekranların durduğu düzlem fareyi hafifçe izler. Çizimin kendisi HTML ve CSS 3D.
(function () {
  const banner = document.querySelector("header");
  const duzlem = banner.querySelector(".duzlem");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const egil = (x, y) => { duzlem.style.setProperty("--x", x); duzlem.style.setProperty("--y", y); };
  banner.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const k = banner.getBoundingClientRect();
    egil((e.clientX - k.left) / k.width * 2 - 1, (e.clientY - k.top) / k.height * 2 - 1);
  });
  banner.addEventListener("pointerleave", () => egil(0, 0));
})();
