import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { del, get, patch, post } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Notice } from "../components/ui";
import {
  isValidUsername,
  normalizeUsername,
  USERNAME_ERROR,
} from "../lib/utils";
import ProfileAvatarPicker from "../features/profile/ProfileAvatarPicker";

export default function EditProfilePage() {
  const { user, patchUser } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", username: "", bio: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [savedPhotoUrl, setSavedPhotoUrl] = useState(
    user?.profileImageUrl || null,
  );
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    get(`/users/${user.username}`)
      .then((j) => {
        setF({
          name: j.data.name,
          username: j.data.username,
          bio: j.data.bio || "",
        });
        setSavedPhotoUrl(j.data.profileImageUrl || null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const pick = (e) => {
    const x = e.target.files?.[0];
    e.target.value = "";
    if (!x) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(x.type) ||
      x.size > 10 * 1024 * 1024
    ) {
      return setError("Gunakan JPEG, PNG, atau WebP maksimal 10 MB.");
    }
    setError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(x);
    setPreviewUrl(URL.createObjectURL(x));
    setRemovePhoto(false);
  };

  const clearPhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (savedPhotoUrl) setRemovePhoto(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const username = normalizeUsername(f.username);
    if (f.name.trim().length < 2) return setError("Nama minimal 2 karakter.");
    if (!isValidUsername(username)) return setError(USERNAME_ERROR);
    if (f.bio.length > 160) return setError("Bio maksimal 160 karakter.");
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = await patch("/users/me", {
        name: f.name.trim(),
        username,
        bio: f.bio.trim(),
      });
      let nextPhotoUrl =
        updated?.data?.profileImageUrl !== undefined
          ? updated.data.profileImageUrl
          : savedPhotoUrl;

      if (selectedFile) {
        const fd = new FormData();
        fd.append("image", selectedFile);
        const up = await post("/users/me/profile-image", fd);
        nextPhotoUrl = up?.data?.profileImageUrl || null;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(null);
        setPreviewUrl(null);
        setSavedPhotoUrl(nextPhotoUrl);
        setRemovePhoto(false);
      } else if (removePhoto && savedPhotoUrl) {
        await del("/users/me/profile-image");
        nextPhotoUrl = null;
        setSavedPhotoUrl(null);
        setRemovePhoto(false);
      }

      patchUser({
        name: f.name.trim(),
        username,
        bio: f.bio.trim() || null,
        profileImageUrl: nextPhotoUrl,
      });
      nav(`/u/${username}`);
    } catch (err) {
      setError(err.message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="wrap">
        <p className="empty">Memuat profil…</p>
      </main>
    );
  }

  const displayedPhoto = previewUrl || (!removePhoto ? savedPhotoUrl : null);

  return (
    <main className="epwrap">
      <ProfileAvatarPicker
        name={f.name || user.username}
        photoUrl={displayedPhoto}
        busy={busy}
        onPickFile={pick}
        onClearPhoto={clearPhoto}
      />
      <form className="epform" onSubmit={submit} noValidate>
        <h1>Edit Profil</h1>
        <Notice>{error}</Notice>
        <label className="field">
          Nama
          <span className="inp">
            <input
              value={f.name}
              maxLength={100}
              onChange={set("name")}
              placeholder="Nama lengkap"
            />
          </span>
        </label>
        <label className="field">
          Username
          <span className="inp">
            <span>@</span>
            <input
              value={f.username}
              maxLength={30}
              onChange={(e) =>
                setF({ ...f, username: e.target.value.toLowerCase() })
              }
              placeholder="username_kamu"
              autoComplete="off"
            />
          </span>
        </label>
        <label className="field">
          Bio
          <textarea
            rows={3}
            maxLength={160}
            value={f.bio}
            onChange={set("bio")}
            placeholder="Ceritakan sedikit tentang dirimu"
          />
        </label>
        <button className="btn block" disabled={busy}>
          {busy ? "Menyimpan…" : "Simpan Perubahan"}
        </button>
      </form>
    </main>
  );
}
