import { useEffect, useState } from "react";
import { patch } from "../lib/api";
import { Notice } from "./ui";

// PATCH /users/me: { name, bio }.
export default function EditProfileDialog({ profile, onClose, onSaved }) {
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const save = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Nama minimal 2 karakter.");
    setBusy(true);
    setError("");
    try {
      await patch("/users/me", { name: name.trim(), bio: bio.trim() });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="dlgbg"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="dlg"
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-label="Edit profile"
      >
        <h2>Edit profile</h2>
        <Notice>{error}</Notice>
        <label className="field">
          Nama
          <input
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Bio ({bio.length}/160)
          <textarea
            rows={3}
            maxLength={160}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </label>
        <div className="row">
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </form>
    </div>
  );
}
