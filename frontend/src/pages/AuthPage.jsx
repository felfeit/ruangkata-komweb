import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Notice } from "../components/ui";
import { normalizeUsername } from "../lib/utils";
import AuthField from "../features/auth/AuthField";
import { validateAuthForm } from "../features/auth/authValidation";

export default function AuthPage({ mode }) {
  const isReg = mode === "register";
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || "/";
  const [f, setF] = useState({
    name: "",
    username: "",
    email: "",
    identifier: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const msg = validateAuthForm(f, isReg);
    if (msg) return setError(msg);
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      if (isReg) {
        await register({
          name: f.name.trim(),
          username: normalizeUsername(f.username),
          email: f.email.trim().toLowerCase(),
          password: f.password,
        });
      } else {
        await login(f.identifier.trim(), f.password);
      }
      nav(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <main className="authpage">
      <form className="authform" onSubmit={submit} noValidate>
        <h1>
          {isReg ? (
            <>
              Mulai menulis
              <br />
              bersama RuangKata
            </>
          ) : (
            <>
              Selamat datang kembali
              <br />
              di RuangKata
            </>
          )}
        </h1>
        <p className="sub">
          {isReg
            ? "Buat akun untuk menerbitkan cerita, mengikuti penulis favorit, dan menyimpan bacaan."
            : "Masuk ke akunmu untuk melanjutkan menulis, berdiskusi, dan menyimpan bacaan."}
        </p>
        <Notice>{error}</Notice>
        {isReg ? (
          <>
            <AuthField
              label="Nama"
              icon="user"
              value={f.name}
              onChange={set("name")}
              placeholder="Nama lengkap"
              autoComplete="name"
            />
            <AuthField
              label="Username"
              icon="at"
              value={f.username}
              onChange={(e) =>
                setF({ ...f, username: e.target.value.toLowerCase() })
              }
              placeholder="username_kamu"
              autoComplete="username"
              maxLength={30}
            />
            <AuthField
              label="Email"
              icon="mail"
              type="email"
              value={f.email}
              onChange={set("email")}
              placeholder="nama@contoh.com"
              autoComplete="email"
            />
          </>
        ) : (
          <AuthField
            label="Username atau Email"
            icon="at"
            value={f.identifier}
            onChange={set("identifier")}
            placeholder="Username atau email"
            autoComplete="username"
          />
        )}
        <AuthField
          label="Password"
          icon="lock"
          type="password"
          value={f.password}
          onChange={set("password")}
          placeholder={isReg ? "Minimal 8 karakter" : "Masukkan password"}
          autoComplete={isReg ? "new-password" : "current-password"}
        />
        <button className="btn block" disabled={busy}>
          {busy ? "Memproses…" : isReg ? "Daftar" : "Masuk"}
        </button>
        <p className="legal">
          {isReg ? (
            <>
              Sudah punya akun?{" "}
              <Link to="/masuk">
                <b>Masuk</b>
              </Link>
            </>
          ) : (
            <>
              Belum punya akun?{" "}
              <Link to="/daftar">
                <b>Daftar</b>
              </Link>
            </>
          )}
        </p>
      </form>
    </main>
  );
}
