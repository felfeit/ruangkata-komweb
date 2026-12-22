import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Icon, Notice } from "../components/ui";

function Field({ label, icon, type = "text", value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label className="field">{label}
      <span className="inp">
        <Icon n={icon} />
        <input type={isPw && show ? "text" : type} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} />
        {isPw && <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"}><Icon n="eye" /></button>}
      </span>
    </label>
  );
}

export default function AuthPage({ mode }) {
  const isReg = mode === "register";
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || "/";
  const [f, setF] = useState({ name: "", username: "", email: "", identifier: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (user) return <Navigate to={from} replace />;

  // Validasi UX; backend tetap yang menentukan (NFR-07).
  const check = () => {
    if (!isReg) return !f.identifier || !f.password ? "Isi username/email dan password." : "";
    if (f.name.trim().length < 2 || f.name.length > 100) return "Nama harus 2–100 karakter.";
    if (!/^[a-z0-9_]{3,30}$/.test(f.username)) return "Username 3–30 karakter: huruf kecil, angka, dan underscore.";
    if (!/^\S+@\S+\.\S+$/.test(f.email) || f.email.length > 254) return "Format email tidak valid.";
    if (f.password.length < 8 || new TextEncoder().encode(f.password).length > 72) return "Password minimal 8 karakter dan maksimal 72 byte.";
    return "";
  };
  const submit = async (e) => {
    e.preventDefault();
    const msg = check();
    if (msg) return setError(msg);
    setBusy(true); setError("");
    try {
      if (isReg) await register({ name: f.name.trim(), username: f.username, email: f.email.trim().toLowerCase(), password: f.password });
      else await login(f.identifier.trim(), f.password);
      nav(from, { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  // Teks dan placeholder mengikuti Figma (Sign In dan Sign Up).
  return (
    <main className="authpage">
      <form className="authform" onSubmit={submit} noValidate>
        <h1>Mulai menulis<br />bersama RuangKata</h1>
        <p className="sub">Buat akun untuk menerbitkan cerita, mengikuti penulis favorit, dan menyimpan bacaan.</p>
        <Notice>{error}</Notice>
        {isReg ? (
          <>
            <Field label="Nama" icon="user" value={f.name} onChange={set("name")} placeholder="Example User" autoComplete="name" />
            <Field label="Username" icon="at" value={f.username} onChange={set("username")} placeholder="example" autoComplete="username" />
            <Field label="Email" icon="mail" type="email" value={f.email} onChange={set("email")} placeholder="example@example.com" autoComplete="email" />
          </>
        ) : (
          <Field label="Username" icon="at" value={f.identifier} onChange={set("identifier")} placeholder="example" autoComplete="username" />
        )}
        <Field label="Password" icon="lock" type="password" value={f.password} onChange={set("password")} placeholder="Minimal 8 karakter" autoComplete={isReg ? "new-password" : "current-password"} />
        <button className="btn block" disabled={busy}>{busy ? "Memproses…" : "Daftar"}</button>
        <p className="legal">{isReg ? <>Sudah punya akun? <Link to="/masuk"><b>Masuk</b></Link></> : <>Belum Punya Akun? <Link to="/daftar"><b>Daftar</b></Link></>}</p>
      </form>
    </main>
  );
}