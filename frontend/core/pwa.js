/* Pendaftaran service worker PWA (lihat sw.js: network-only, tidak menyimpan data API). */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js?v=20261013-MASTER-DATA-MANAGER1", { scope: "./" }).catch(err => console.warn("PWA service worker:", err)));
}
