import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { del, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Icon } from "./ui";
import { fmt } from "../lib/utils";

// Fitur interaksi hanya untuk user login. Guest yang menekan tombol dibawa ke halaman login,
// lalu kembali ke halaman ini setelah masuk.
export function useGate() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  return (fn) => (user ? fn() : nav("/masuk", { state: { from: loc.pathname + loc.search } }));
}

// Toggle optimistis: UI berubah dulu, dikembalikan bila request gagal.
// Kontrak (docs/07): PUT = aktifkan, DELETE = batalkan. Path follow adalah usulan, perlu disepakati dengan backend.
function useRemoteToggle({ on0, n0 = 0, path }) {
  const gate = useGate();
  const [s, setS] = useState({ on: !!on0, n: n0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => { setS({ on: !!on0, n: n0 }); }, [on0, n0]);

  const toggle = () => gate(async () => {
    if (busy) return;
    const prev = s, on = !s.on;
    setS({ on, n: Math.max(0, s.n + (on ? 1 : -1)) });
    setBusy(true);
    try {
      const j = await (on ? put(path) : del(path));
      if (path.endsWith("/like") && typeof j?.data?.likeCount === "number") setS({ on, n: j.data.likeCount });
    } catch { setS(prev); } finally { setBusy(false); }
  });
  return [s, toggle];
}

export function LikeButton({ article }) {
  const [s, toggle] = useRemoteToggle({ on0: article.likedByMe, n0: article.likeCount ?? 0, path: `/articles/${article.id}/like` });
  return (
    <button className="act-btn" aria-pressed={s.on} onClick={toggle} aria-label={s.on ? "Batal suka" : "Suka"}>
      <Icon n="heart" /><span>{fmt(s.n)}</span>
    </button>
  );
}

export function BookmarkButton({ article, label }) {
  const [s, toggle] = useRemoteToggle({ on0: article.bookmarkedByMe, path: `/articles/${article.id}/bookmark` });
  return (
    <button className="act-btn" aria-pressed={s.on} onClick={toggle} aria-label={s.on ? "Hapus dari simpanan" : "Simpan"}>
      <Icon n="mark" />{label && <span>{s.on ? "Tersimpan" : label}</span>}
    </button>
  );
}

export function FollowButton({ author }) {
  const { user } = useAuth();
  const [s, toggle] = useRemoteToggle({ on0: author?.isFollowing, path: `/users/${author?.id}/follow` });
  if (!author || (user?.id && user.id === author.id)) return null;
  return <button className="fbtn" aria-pressed={s.on} onClick={toggle}>{s.on ? "Mengikuti" : "Ikuti"}</button>;
}