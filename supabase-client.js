(function () {
  const config = window.TECHZONE_SUPABASE_CONFIG || {};
  const baseUrl = String(config.url || "").replace(/\/+$/, "");

  async function parseResponse(response) {
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      const message = data && typeof data === "object"
        ? data.message || data.msg || data.error_description || data.error
        : data;
      throw new Error(message || `Supabase request failed (${response.status})`);
    }
    return data;
  }

  async function request(resource, options) {
    if (!baseUrl || !config.publicKey) throw new Error("إعداد اتصال Supabase غير مكتمل.");
    const settings = options || {};
    const headers = {
      apikey: config.publicKey,
      Authorization: `Bearer ${settings.accessToken || config.publicKey}`,
      Accept: "application/json"
    };
    if (settings.body !== undefined) headers["Content-Type"] = "application/json";
    if (settings.prefer) headers.Prefer = settings.prefer;
    const response = await fetch(`${baseUrl}/rest/v1/${resource}`, {
      method: settings.method || "GET",
      headers,
      body: settings.body === undefined ? undefined : JSON.stringify(settings.body)
    });
    return parseResponse(response);
  }

  async function rpc(functionName, args, accessToken) {
    return request(`rpc/${encodeURIComponent(functionName)}`, {
      method: "POST",
      body: args,
      accessToken
    });
  }

  async function signIn(email, password) {
    if (!baseUrl || !config.publicKey) throw new Error("إعداد اتصال Supabase غير مكتمل.");
    const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: config.publicKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });
    return parseResponse(response);
  }

  async function getUser(accessToken) {
    if (!baseUrl || !config.publicKey) throw new Error("إعداد اتصال Supabase غير مكتمل.");
    const response = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: {
        apikey: config.publicKey,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json"
      }
    });
    return parseResponse(response);
  }

  function createTrackingToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function hashTrackingToken(token) {
    const bytes = new TextEncoder().encode(token);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  window.TechZoneSupabase = {
    config,
    request,
    rpc,
    signIn,
    getUser,
    createTrackingToken,
    hashTrackingToken
  };
})();
