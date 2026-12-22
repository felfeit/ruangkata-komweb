import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Icon, Notice } from "../components/ui";

// PUT /users/me (usulan, belum ada di docs/07): { name, username, bio }. Username harus unik (409 bila sudah dipakai).
export default function EditProfilePage() {
  const { user, patchUser } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", username: "", bio: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(null);
  const file = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    get(`/users/${user.username}`)
      .then((j) => setF({ name: j.data.name, username: j.data.username, bio: j.data.bio || "" }))
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []); // eslint-disable-line

  const pick = (e) => {
    const x = e.target.files?.[0];
    e.target.value = "";
    if (!x) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(x.type) || x.size > 10 * 1024 * 1024) return alert("Gunakan JPEG, PNG, atau WebP maksimal 10 MB.");
    setPhoto(URL.createObjectURL(x));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setError("Nama minimal 2 karakter.");
    if (!/^[a-z0-9_]{3,30}$/.test(f.username)) return setError("Username 3–30 karakter: huruf kecil, angka, dan underscore.");
    if (f.bio.length > 160) return setError("Bio maksimal 160 karakter.");
    setBusy(true); setError("");
    try {
      await put("/users/me", { name: f.name.trim(), username: f.username, bio: f.bio.trim() });
      patchUser({ name: f.name.trim(), username: f.username });
      nav(`/u/${f.username}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (loading) return <main className="wrap"><p className="empty">Memuat…</p></main>;
  return (
    <main className="epwrap">
      <div className="epav">
        {photo ? <img src={photo} alt="Foto profil" /> : <Avatar name={f.name || user.username} size={64} />}
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
        <button type="button" onClick={() => file.current.click()} aria-label="Ganti foto profil" title="Foto tersimpan setelah fitur upload di backend tersedia"><Icon n="pen" s={13} /></button>
      </div>
      <form className="epform" onSubmit={submit} noValidate>
        <h1>Edit Profile</h1>
        <Notice>{error}</Notice>
        <label className="field">Nama
          <span className="inp"><input value={f.name} maxLength={100} onChange={set("name")} placeholder="Nama lengkap" /></span>
        </label>
        <label className="field">Username
          <span className="inp"><span>@</span><input value={f.username} maxLength={30} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} placeholder="username" autoComplete="off" /></span>
        </label>
        <label className="field">Bio
          <textarea rows={3} maxLength={160} value={f.bio} onChange={set("bio")} placeholder="Ceritakan sedikit tentang dirimu" />
        </label>
        <button className="btn block" disabled={busy}>{busy ? "Menyimpan…" : "submit"}</button>
      </form>
    </main>
  );
}