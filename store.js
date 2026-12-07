// Tiny stand-in for the old Claude artifact database, backed by Emilee's Apps Script store.
// makeStore(app) reads the key from the URL hash (#k=KEY) or localStorage.
(function () {
  const API = "https://script.google.com/macros/s/AKfycbwje-Sgb3KW7xM1zTjNEU_5ANi5igozXTSF2dzKNip2AdC7laLXR96XGnPcadVEd6iayQ/exec";
  function makeStore(app) {
    let KEY = "";
    try {
      const m = (location.hash || "").match(/k=([A-Za-z0-9]+)/);
      KEY = m ? m[1] : "";
      if (KEY) localStorage.setItem(app + "-key", KEY); else KEY = localStorage.getItem(app + "-key") || "";
    } catch (e) {}
    if (!KEY) return null;
    let cache = {}, loaded = false;
    const subs = [];
    async function call(body) {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ k: KEY, app }, body)) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "failed");
      return d;
    }
    async function refresh() {
      const d = await call({ action: "get" });
      cache = d.docs || {}; loaded = true;
      subs.forEach(fn => { try { fn(); } catch (e) {} });
      return cache;
    }
    function docSnap(path) {
      const has = Object.prototype.hasOwnProperty.call(cache, path);
      return { exists: has, id: path.split("/").pop(), data: () => cache[path], metadata: { hasPendingWrites: false } };
    }
    const store = {
      ready: refresh,
      doc(path) {
        return {
          async get() { if (!loaded) await refresh(); return docSnap(path); },
          async set(v) { cache[path] = v; await call({ action: "set", key: path, value: v }); },
          async update(v) { cache[path] = Object.assign({}, cache[path] || {}, v); await call({ action: "set", key: path, value: cache[path] }); },
          onSnapshot(cb, err) { const fn = () => cb(docSnap(path)); subs.push(fn); if (loaded) fn(); return () => {}; }
        };
      },
      collection(name) {
        return {
          onSnapshot(cb, err) {
            const fn = () => cb({ docs: Object.keys(cache).filter(k => k.indexOf(name + "/") === 0 && k.split("/").length === 2).map(k => docSnap(k)) });
            subs.push(fn); if (loaded) fn(); return () => {};
          }
        };
      }
    };
    // poll so the other person's changes show up
    setInterval(() => { if (document.visibilityState === "visible") refresh().catch(() => {}); }, 30000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh().catch(() => {}); });
    return store;
  }
  window.makeStore = makeStore;
})();
