(() => {
  const root = new URL('../', document.currentScript.src);
  const key = 'da1:guest';
  if (document.currentScript.hasAttribute('data-login-page')) {
    document.getElementById('continue-as-guest').onclick = () => {
      try {
        sessionStorage.setItem(key, '1');
        sessionStorage.setItem(key + ":welcome", "1");
        root.search = location.search;
        root.hash = location.hash;
        location.replace(root);
      } catch {
        document.getElementById('status').textContent = 'Hãy cho phép trình duyệt lưu phiên khách.';
      }
    };
    return;
  }
  function checkGuest() {
    try { if (sessionStorage.getItem(key) === '1') return; } catch {}
    document.documentElement.style.visibility = 'hidden';
    location.replace(new URL('login/index.html' + location.search + location.hash, root));
  }
  checkGuest();
  document.addEventListener("DOMContentLoaded", () => {
    const welcome = document.getElementById("welcomeDialog");
    if (!welcome || document.documentElement.style.visibility === "hidden") return;
    const pending = key + ":welcome";
    if (sessionStorage.getItem(pending) !== "1") return;
    welcome.showModal();
    sessionStorage.removeItem(pending);
    welcome.addEventListener("click", (event) => {
      if (event.target === welcome) welcome.close();
    });
  });
  window.addEventListener('pageshow', checkGuest);
})();
