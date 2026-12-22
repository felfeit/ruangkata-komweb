// SERVER TIRUAN untuk development frontend RuangKata. BUKAN backend asli.
// Mengikuti docs/07-api-reference.md; data di memory (hilang saat restart).
// Endpoint tambahan (usulan, belum ada di docs): GET /bookmarks, PUT/DELETE /users/:id/follow,
// serta field subtitle, topics, likeCount, commentCount, likedByMe, bookmarkedByMe, user.followerCount, user.isFollowing.
// Jalankan: node mock-server.mjs  (port 5000)
import http from "node:http";
import crypto from "node:crypto";

const PORT = 5000, EDIT_MS = 15 * 60 * 1000;
const users = [], articles = [], comments = [], refresh = new Map();
const likes = new Set(), bookmarks = new Set(), follows = new Set(); // isi: "userId|targetId"
let curMe = null; // user yang sedang mengirim request (diisi per request, kode di bawah sinkron)

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const accessFor = (u) => `${b64({ alg: "none" })}.${b64({ sub: u.id, username: u.username, name: u.name, email: u.email, exp: Date.now() / 1000 + 900 })}.mock`;
const pub = (u) => ({ id: u.id, name: u.name, username: u.username, email: u.email });
const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artikel";
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const countEnd = (set, id) => [...set].filter((k) => k.endsWith("|" + id)).length;

// ---- data awal ----
const mk = (name, username, base) => ({ id: crypto.randomUUID(), name, username, email: `${username}@example.com`, password: "password123", baseFollowers: base });
const [ayu, dea, raka, sinta, nadia] = [mk("Ayu Larasati", "ayu", 8200), mk("Dea Anindya", "dea", 3100), mk("Raka Pradipta", "raka", 12000), mk("Sinta Dewi", "sinta", 8000), mk("Nadia Kartika", "nadia", 5400)];
users.push(ayu, dea, raka, sinta, nadia);
ayu.bio = "Penulis esai. Suka menulis pelan."; dea.bio = "Kolumnis budaya, anak kos."; raka.bio = "Penulis teknologi."; sinta.bio = "Novelis dan cerpenis."; nadia.bio = "Desainer dan esais.";
const seed = (u, title, subtitle, md, topic, likeBase, hours) => articles.push({
  id: crypto.randomUUID(), userId: u.id, title, subtitle, slug: slugify(title), status: "PUBLISHED", categoryId: null,
  topics: [topic], likeBase, contentMarkdown: md, publishedAt: ago(hours), createdAt: ago(hours) });
seed(ayu, "Menulis Pelan di Zaman Serba Cepat: Sebuah Pembelaan", "Ketika semua orang berlomba menerbitkan, sekelompok penulis justru kembali ke draft, ke jeda, ke naskah yang dibiarkan mengendap.",
  "Di sebuah kafe kecil di Yogyakarta, enam penulis duduk melingkar tanpa ponsel. Tidak ada tenggat, tidak ada target kata.\n\n## Jeda adalah bagian dari naskah\n\nNaskah yang dibiarkan mengendap tiga hari biasanya terbaca berbeda. Kalimat yang dulu terasa cerdas tampak berlebihan, dan paragraf yang dulu diragukan justru menemukan suaranya.\n\n> Menulis cepat memuaskan dalam sehari. Menulis pelan membuatmu bertahan seumur hidup.\n\nMungkin pembelaan terbaik bagi tulisan yang pelan adalah pembaca yang juga mau membaca pelan.", "Esai", 4240, 60);
seed(dea, "Kota, Kos, dan Naskah yang Tak Kunjung Selesai", "Tentang menulis di kamar 3×4, tetangga yang berisik, dan mengapa keterbatasan justru melahirkan gaya.", "Kamar kos sempit mengajari saya menulis pendek dan padat.\n\nKeterbatasan memaksa memilih kata.", "Budaya", 1200, 80);
seed(raka, "Saya Berhenti Menulis untuk Algoritma Selama 90 Hari", "Eksperimen kecil: tanpa SEO, tanpa judul clickbait. Yang terjadi justru mengejutkan.", "Sembilan puluh hari tanpa melihat statistik.\n\nTulisan terasa lebih jujur, pembaca yang tersisa lebih setia.", "Teknologi", 2800, 100);
seed(sinta, "Cerpen: Ibu Menjemur Kenangan di Musim Hujan", "“Jemuran itu tidak pernah kering,” kata Ibu. “Sama seperti rindu.” Sebuah cerpen tentang kehilangan.", "Hujan belum berhenti sejak Selasa.\n\nIbu tetap menjemur, seolah kenangan bisa kering oleh keras kepala.", "Fiksi", 3100, 120);
seed(nadia, "Desain yang Jujur: Belajar dari Sampul Buku Jadul", "Kertas murah, tinta terbatas, tapi rasanya abadi. Apa yang hilang dari desain digital hari ini?", "Sampul buku lama hanya punya dua warna.\n\nJustru karena itu tipografinya berani.", "Desain", 986, 140);
const addC = (u, art, content, h) => comments.push({ id: crypto.randomUUID(), userId: u.id, articleId: art.id, content, createdAt: ago(h), updatedAt: ago(h) });
addC(dea, articles[0], "Kalimat soal jeda sebagai penyuntingan paling jujur itu mengena sekali. Terima kasih sudah menulis ini.", 2);
addC(raka, articles[0], "Saya mulai mencoba menyimpan draft tiga hari, dan hasilnya benar-benar berbeda.", 3);
addC(nadia, articles[0], "Pembelaan yang elegan. Semoga makin banyak ruang untuk tulisan yang pelan.", 5);

// ---- bentuk response ----
const shapeUser = (u) => ({ id: u.id, name: u.name, username: u.username, bio: u.bio || "", followerCount: u.baseFollowers + countEnd(follows, u.id), isFollowing: !!curMe && follows.has(curMe.id + "|" + u.id) });
const nLikes = (a) => (a.likeBase || 0) + countEnd(likes, a.id);
const shapeArticle = (a) => {
  const { likeBase, ...rest } = a;
  return { ...rest, user: shapeUser(users.find((x) => x.id === a.userId)), category: null, likeCount: nLikes(a),
    commentCount: comments.filter((c) => c.articleId === a.id).length,
    likedByMe: !!curMe && likes.has(curMe.id + "|" + a.id), bookmarkedByMe: !!curMe && bookmarks.has(curMe.id + "|" + a.id) };
};
const shapeComment = (c) => { const u = users.find((x) => x.id === c.userId); return { ...c, author: { id: u.id, name: u.name, username: u.username } }; };
const page = (list, q) => { const p = Math.max(1, +q.get("page") || 1), l = Math.min(50, Math.max(1, +q.get("limit") || 10)); return { data: list.slice((p - 1) * l, p * l), pagination: { page: p, limit: l, total: list.length, totalPages: Math.ceil(list.length / l) } }; };

const cookieOf = (req) => Object.fromEntries((req.headers.cookie || "").split(";").filter(Boolean).map((c) => c.trim().split("=")));
const setCookie = (res, v, maxAge) => res.setHeader("Set-Cookie", `rt=${v}; HttpOnly; SameSite=Lax; Path=/api/v1/auth; Max-Age=${maxAge}`);
const issue = (res, u) => { const t = crypto.randomBytes(32).toString("hex"); refresh.set(t, { userId: u.id, revoked: false }); setCookie(res, t, 14 * 86400); };
const send = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const ok = (res, data, msg = "OK", code = 200) => send(res, code, { success: true, message: msg, data });
const fail = (res, code, message) => send(res, code, { success: false, message });
const strOk = (v, max) => typeof v === "string" && v.trim() && v.length <= max;

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x"), path = url.pathname.replace(/^\/api\/v1/, ""), q = url.searchParams, m = req.method;
  if (!url.pathname.startsWith("/api/v1")) return fail(res, 404, "Not found");
  let body = {};
  if (["POST", "PUT"].includes(m)) { let raw = ""; for await (const c of req) raw += c; try { body = raw ? JSON.parse(raw) : {}; } catch { return fail(res, 400, "Malformed JSON"); } }

  let me = null;
  const bearer = (req.headers.authorization || "").replace("Bearer ", "");
  if (bearer) try { const p = JSON.parse(Buffer.from(bearer.split(".")[1], "base64url")); if (p.exp > Date.now() / 1000) me = users.find((u) => u.id === p.sub); } catch {}
  curMe = me;
  const needAuth = () => (me ? true : (fail(res, 401, "Access token tidak valid atau tidak tersedia"), false));
  let r;

  // ---- auth ----
  if (m === "POST" && path === "/auth/register") {
    const { name = "", username = "", email = "", password = "" } = body;
    if (name.length < 2 || !/^[a-z0-9_]{3,30}$/.test(username) || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return fail(res, 400, "Input tidak valid");
    if (users.some((u) => u.email === email || u.username === username)) return fail(res, 409, "Email atau username sudah digunakan");
    const u = { id: crypto.randomUUID(), name, username, email, password, baseFollowers: 0 }; users.push(u); issue(res, u);
    return ok(res, { user: pub(u), accessToken: accessFor(u) }, "User registered successfully", 201);
  }
  if (m === "POST" && path === "/auth/login") {
    if (!body.identifier || !body.password) return fail(res, 400, "Input tidak valid");
    const u = users.find((x) => (x.email === body.identifier || x.username === body.identifier) && x.password === body.password);
    if (!u) return fail(res, 401, "Kredensial tidak valid");
    issue(res, u); return ok(res, { user: pub(u), accessToken: accessFor(u) }, "Login successful");
  }
  if (m === "POST" && path === "/auth/refresh") {
    const rec = refresh.get(cookieOf(req).rt);
    if (!rec) return fail(res, 401, "Refresh token tidak valid");
    if (rec.revoked) { for (const v of refresh.values()) if (v.userId === rec.userId) v.revoked = true; return fail(res, 401, "Refresh token sudah dicabut"); }
    rec.revoked = true; const u = users.find((x) => x.id === rec.userId); issue(res, u);
    return ok(res, { accessToken: accessFor(u) }, "Token refreshed");
  }
  if (m === "POST" && path === "/auth/logout") { const rec = refresh.get(cookieOf(req).rt); if (rec) rec.revoked = true; setCookie(res, "", 0); return ok(res, null, "Logged out"); }

  // ---- artikel ----
  if (m === "GET" && path === "/articles") {
    const s = (q.get("search") || "").toLowerCase();
    const list = articles.filter((a) => a.status === "PUBLISHED" && a.title.toLowerCase().includes(s) && (!q.get("topic") || a.topics.includes(q.get("topic")))).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map(shapeArticle);
    const { data, pagination } = page(list, q); return send(res, 200, { success: true, data, pagination });
  }
  if (m === "GET" && path === "/articles/my") {
    if (!needAuth()) return;
    const st = q.get("status"); const list = articles.filter((a) => a.userId === me.id && (!st || a.status === st)).map(shapeArticle);
    const { data, pagination } = page(list, q); return send(res, 200, { success: true, data, pagination });
  }
  if (m === "POST" && path === "/articles") {
    if (!needAuth()) return;
    const { title = "", subtitle = "", contentMarkdown = "", status = "DRAFT", topics = [] } = body;
    if (!strOk(title, 255) || !strOk(contentMarkdown, 1e6) || String(subtitle).length > 140 || !["DRAFT", "PUBLISHED"].includes(status)) return fail(res, 400, "Input tidak valid");
    let slug = slugify(title); while (articles.some((a) => a.slug === slug)) slug += "-" + crypto.randomBytes(2).toString("hex");
    const a = { id: crypto.randomUUID(), userId: me.id, title: title.trim(), subtitle: String(subtitle).trim(), slug, contentMarkdown, status, categoryId: null,
      topics: Array.isArray(topics) ? topics.slice(0, 5).map(String) : [], likeBase: 0, publishedAt: status === "PUBLISHED" ? new Date().toISOString() : null, createdAt: new Date().toISOString() };
    articles.push(a); return ok(res, shapeArticle(a), "Article created successfully", 201);
  }
  if ((r = path.match(/^\/articles\/([^/]+)$/))) {
    const key = r[1], a = articles.find((x) => x.id === key || x.slug === key);
    if (m === "GET") return a && a.status === "PUBLISHED" ? ok(res, shapeArticle(a)) : fail(res, 404, "Artikel tidak ditemukan");
    if (!needAuth()) return;
    if (!a || a.userId !== me.id) return fail(res, 404, "Artikel tidak ditemukan");
    if (m === "PUT") {
      if (body.title !== undefined) a.title = String(body.title).trim();
      if (body.subtitle !== undefined) a.subtitle = String(body.subtitle).trim().slice(0, 140);
      if (body.contentMarkdown !== undefined) a.contentMarkdown = body.contentMarkdown;
      if (Array.isArray(body.topics)) a.topics = body.topics.slice(0, 5).map(String);
      if (body.status && body.status !== a.status) { if (!["DRAFT", "PUBLISHED"].includes(body.status)) return fail(res, 400, "Status tidak valid"); a.status = body.status; a.publishedAt = body.status === "PUBLISHED" ? new Date().toISOString() : null; }
      return ok(res, shapeArticle(a), "Article updated successfully");
    }
    if (m === "DELETE") { articles.splice(articles.indexOf(a), 1); for (let i = comments.length - 1; i >= 0; i--) if (comments[i].articleId === a.id) comments.splice(i, 1); return ok(res, { id: a.id }, "Article deleted successfully"); }
  }

  // ---- like & bookmark (PUT/DELETE sesuai docs/07), daftar bookmark, follow ----
  if ((r = path.match(/^\/articles\/([^/]+)\/(like|bookmark)$/))) {
    if (!needAuth()) return;
    const a = articles.find((x) => x.id === r[1] && x.status === "PUBLISHED");
    if (!a) return fail(res, 404, "Artikel tidak ditemukan");
    const set = r[2] === "like" ? likes : bookmarks, key = me.id + "|" + a.id;
    if (m === "PUT") set.add(key); else if (m === "DELETE") set.delete(key); else return fail(res, 405, "Method not allowed");
    return ok(res, { liked: likes.has(key), bookmarked: bookmarks.has(key), likeCount: nLikes(a) });
  }
  if (m === "GET" && path === "/bookmarks") {
    if (!needAuth()) return;
    const list = [...bookmarks].filter((k) => k.startsWith(me.id + "|")).map((k) => articles.find((a) => a.id === k.split("|")[1])).filter((a) => a && a.status === "PUBLISHED").map(shapeArticle);
    const { data, pagination } = page(list, q); return send(res, 200, { success: true, data, pagination });
  }
  if ((r = path.match(/^\/users\/([^/]+)\/follow$/))) {
    if (!needAuth()) return;
    const t = users.find((u) => u.id === r[1]);
    if (!t) return fail(res, 404, "User tidak ditemukan");
    if (t.id === me.id) return fail(res, 400, "Tidak bisa mengikuti diri sendiri");
    const key = me.id + "|" + t.id;
    if (m === "PUT") follows.add(key); else if (m === "DELETE") follows.delete(key); else return fail(res, 405, "Method not allowed");
    return ok(res, { following: follows.has(key), followerCount: shapeUser(t).followerCount });
  }
    if (m === "GET" && path === "/topics") {
    const counts = {};
    articles.filter((a) => a.status === "PUBLISHED").forEach((a) => a.topics.forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    return ok(res, Object.entries(counts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count));
  }
  // ---- pencarian dan profil (usulan, belum ada di docs/07) ----
  if (m === "GET" && path === "/search") {
    const term = (q.get("q") || "").trim().toLowerCase(), lim = Math.min(50, Math.max(1, +q.get("limit") || 5));
    if (!term) return ok(res, { articles: [], people: [], topics: [] });
    const pubd = articles.filter((a) => a.status === "PUBLISHED");
    return ok(res, {
      articles: pubd.filter((a) => (a.title + " " + a.subtitle + " " + a.contentMarkdown + " " + a.topics.join(" ")).toLowerCase().includes(term))
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, lim).map(shapeArticle),
      people: users.filter((u) => (u.name + " " + u.username + " " + (u.bio || "")).toLowerCase().includes(term)).slice(0, lim).map(shapeUser),
      topics: [...new Set(pubd.flatMap((a) => a.topics))].filter((t) => t.toLowerCase().includes(term)).slice(0, lim),
    });
  }
  if (m === "PUT" && path === "/users/me") {
    if (!needAuth()) return;
    if (body.name !== undefined) { if (!strOk(body.name, 100) || body.name.trim().length < 2) return fail(res, 400, "Nama harus 2–100 karakter"); me.name = body.name.trim(); }
        if (body.username !== undefined) {
      const un = String(body.username).trim().toLowerCase();
      if (!/^[a-z0-9_]{3,30}$/.test(un)) return fail(res, 400, "Username 3–30 karakter: huruf kecil, angka, dan underscore");
      if (users.some((x) => x.username === un && x.id !== me.id)) return fail(res, 409, "Username sudah digunakan");
      me.username = un;
    }
    if (body.bio !== undefined) { if (String(body.bio).length > 160) return fail(res, 400, "Bio maksimal 160 karakter"); me.bio = String(body.bio).trim(); }
    return ok(res, shapeUser(me), "Profile updated successfully");
  }
  if (m === "GET" && (r = path.match(/^\/users\/([^/]+)$/))) {
    const u = users.find((x) => x.username === r[1]);
    if (!u) return fail(res, 404, "User tidak ditemukan");
    const own = me?.id === u.id;
    return ok(res, { ...shapeUser(u), followingCount: [...follows].filter((k) => k.startsWith(u.id + "|")).length,
      publishedCount: articles.filter((a) => a.userId === u.id && a.status === "PUBLISHED").length,
      ...(own && { draftCount: articles.filter((a) => a.userId === u.id && a.status === "DRAFT").length, savedCount: [...bookmarks].filter((k) => k.startsWith(u.id + "|")).length }) });
  }
  if (m === "GET" && (r = path.match(/^\/users\/([^/]+)\/articles$/))) {
    const u = users.find((x) => x.username === r[1]);
    if (!u) return fail(res, 404, "User tidak ditemukan");
    const list = articles.filter((a) => a.userId === u.id && a.status === "PUBLISHED").sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map(shapeArticle);
    const { data, pagination } = page(list, q); return send(res, 200, { success: true, data, pagination });
  }
  
  // ---- komentar ----
  if ((r = path.match(/^\/comments\/articles\/([^/]+)$/))) {
    const a = articles.find((x) => x.id === r[1] && x.status === "PUBLISHED");
    if (!a) return fail(res, 404, "Artikel tidak ditemukan atau belum dipublikasikan");
    if (m === "GET") { const list = comments.filter((c) => c.articleId === a.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map(shapeComment); const { data, pagination } = page(list, q); return send(res, 200, { success: true, data, pagination }); }
    if (m === "POST") {
      if (!needAuth()) return;
      if (!strOk(body.content, 5000)) return fail(res, 400, "Content tidak valid");
      const now = new Date().toISOString(); const c = { id: crypto.randomUUID(), userId: me.id, articleId: a.id, content: body.content.trim(), createdAt: now, updatedAt: now };
      comments.push(c); return ok(res, shapeComment(c), "Comment created successfully", 201);
    }
  }
  if ((r = path.match(/^\/comments\/([^/]+)$/))) {
    if (!needAuth()) return; const c = comments.find((x) => x.id === r[1]);
    if (!c || c.userId !== me.id) return fail(res, 404, "Komentar tidak ditemukan");
    if (m === "PUT") {
      if (Date.now() - new Date(c.createdAt) > EDIT_MS) return fail(res, 403, "Batas waktu edit 15 menit telah terlewati");
      if (!strOk(body.content, 5000)) return fail(res, 400, "Content tidak valid");
      c.content = body.content.trim(); c.updatedAt = new Date().toISOString(); return ok(res, shapeComment(c), "Comment updated successfully");
    }
    if (m === "DELETE") { comments.splice(comments.indexOf(c), 1); return ok(res, { id: c.id }, "Comment deleted successfully"); }
  }
  fail(res, 404, "Endpoint tidak ditemukan");
}).listen(PORT, () => console.log(`Mock API di http://localhost:${PORT}/api/v1  (akun contoh: ayu / password123)`));