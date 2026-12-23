(() => {
  const script = document.currentScript;
  const root = new URL("../", script.src);
  const login = new URL("login/index.html", root);
  const guestKey = "da1:guest";
  const sso = import(new URL("./sso.mjs", script.src));

  if (script.hasAttribute("data-login-page")) {
    const status = document.getElementById("status");
    const ssoButton = document.getElementById("sign-in-sso");
    const destination = new URL(root);
    const params = new URLSearchParams(location.search);
    const isCallback = params.has("state") && (params.has("code") || params.has("error"));
    destination.search = isCallback ? "" : location.search;
    destination.hash = location.hash;
    document.getElementById("continue-as-guest").addEventListener("click", () => {
      try {
        sessionStorage.setItem(guestKey, "1");
        sessionStorage.setItem(guestKey + ":welcome", "1");
        location.replace(destination);
      } catch {
        status.textContent = "Hãy cho phép trình duyệt lưu phiên khách.";
      }
    });

    if (!ssoButton) return;

    sso.then(async (auth) => {
      if (!auth.configured) {
        status.textContent = "Đăng nhập SSO chưa được cấu hình cho dự án này.";
        return;
      }

      if (isCallback) {
        status.textContent = "Đang xác minh đăng nhập…";
        try {
          const user = await auth.finishSignIn();
          destination.search = user.state?.search || "";
          destination.hash = user.state?.hash || "";
          sessionStorage.removeItem(guestKey);
          location.replace(destination);
          return;
        } catch {
          history.replaceState(null, "", login);
          status.textContent = "Không thể hoàn tất đăng nhập. Bạn có thể thử lại hoặc dùng chế độ khách.";
        }
      }

      ssoButton.disabled = false;
      ssoButton.addEventListener("click", async () => {
        ssoButton.disabled = true;
        status.textContent = "Đang mở trang đăng nhập chung…";
        try {
          await auth.beginSignIn(destination);
        } catch {
          status.textContent = "Không thể mở trang đăng nhập chung. Vui lòng thử lại.";
          ssoButton.disabled = false;
        }
      });
    }).catch(() => {
      status.textContent = "Không thể tải SSO. Bạn vẫn có thể dùng chế độ khách.";
    });
    return;
  }

  async function checkAccess() {
    try {
      if (sessionStorage.getItem(guestKey) === "1") return;
      const user = await (await sso).currentUser();
      if (user?.profile?.sub && !user.expired) {
        const showAccount = () => {
          const logout = document.querySelector("[data-end-guest]");
          if (logout) logout.lastChild.textContent = " Đăng xuất khỏi dự án";
          document.getElementById("current-user-display").textContent = user.profile.email || "Tài khoản HMNC";
        };
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", showAccount, { once: true });
        } else {
          showAccount();
        }
        return;
      }
    } catch {
      // The login page still provides guest access when SSO is unavailable.
    }
    login.search = location.search;
    login.hash = location.hash;
    document.documentElement.style.visibility = "hidden";
    location.replace(login);
  }

  async function endAccess() {
    const isGuest = sessionStorage.getItem(guestKey) === "1";
    if (!isGuest) await (await sso).endSession();
    sessionStorage.removeItem(guestKey);
    sessionStorage.removeItem(guestKey + ":welcome");
    location.replace(login);
  }

  void checkAccess();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) void checkAccess();
  });

  window.endProjectAccess = endAccess;
  document.addEventListener("DOMContentLoaded", () => {
    const welcome = document.getElementById("welcomeDialog");
    if (!welcome || document.documentElement.style.visibility === "hidden") return;
    const pending = guestKey + ":welcome";
    if (sessionStorage.getItem(pending) !== "1") return;
    welcome.showModal();
    sessionStorage.removeItem(pending);
    welcome.addEventListener("click", (event) => {
      if (event.target === welcome) welcome.close();
    });
  });
})();
