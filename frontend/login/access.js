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

  window.accountHistory = (async () => {
    if (sessionStorage.getItem(guestKey) === "1") return null;
    const auth = await sso;
    const initial = await auth.currentUser();
    if (!initial?.profile?.sub) throw new Error("No active session");
    const owner = initial.profile.sub;
    const endpoint = "https://maaftfxyoydehvzhiscg.supabase.co/rest/v1/da1_history";
    async function request(method, query, body) {
      const user = await auth.currentUser();
      if (user?.profile?.sub !== owner || user.expired) throw new Error("Session changed");
      const response = await fetch(endpoint + query, {
        method,
        cache: "no-store",
        headers: {
          apikey: "sb_publishable_X8D6TOACzpRmV8l2Su8xsA_rA0CO5mk",
          Authorization: "Bearer " + user.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("History HTTP " + response.status);
      if (method === "GET") return response.json();
    }
    return {
      owner,
      list: () => request("GET", "?select=payload,created_at&order=id.desc&limit=100"),
      append: records => request("POST", "", records.map(payload => ({ payload }))),
      clear: () => request("DELETE", "?user_id=eq." + encodeURIComponent(owner)),
    };
  })();
  window.addEventListener("storage", event => {
    if (event.key?.startsWith("oidc.user:") && !sessionStorage.getItem(guestKey)) {
      const previous = JSON.parse(event.oldValue)?.profile?.sub;
      const next = JSON.parse(event.newValue)?.profile?.sub;
      if (previous !== next) location.reload();
    }
  });

  async function checkAccess() {
    try {
      if (sessionStorage.getItem(guestKey) === "1") return;
      const historyStore = await window.accountHistory;
      if (historyStore) {
        const user = await (await sso).currentUser();
        const showAccount = () => {
          const label = document.querySelector(".project-account");
          if (label) label.textContent = user.profile.email || "Tài khoản HMNC";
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
