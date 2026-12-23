import { useEffect, useRef, useState } from "react";
import { del, get, post } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";
import { Icon } from "../../components/ui";
import { useGate } from "./useGate";

export function BookmarkButton({ article, label, onError }) {
  const { user, ready } = useAuth();
  const gate = useGate();
  const [on, setOn] = useState(!!article.bookmarkedByMe);
  const [pending, setPending] = useState(null); // null | "save" | "remove"
  const busyRef = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (!user || !article?.id) {
      setOn(false);
      return;
    }
    if (typeof article.bookmarkedByMe === "boolean") {
      setOn(article.bookmarkedByMe);
      return;
    }
    let off = false;
    get(`/bookmarks/articles/${article.id}`)
      .then((j) => {
        if (!off && typeof j?.data?.isBookmarked === "boolean") {
          setOn(j.data.isBookmarked);
        }
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [article?.id, article?.bookmarkedByMe, user?.id, ready]);

  const toggle = () =>
    gate(async () => {
      if (busyRef.current || !article?.id) return;
      const prev = on;
      const next = !on;
      setOn(next);
      busyRef.current = true;
      setPending(next ? "save" : "remove");
      onError?.("");
      try {
        if (next) {
          await post(`/bookmarks/articles/${article.id}`);
        } else {
          await del(`/bookmarks/articles/${article.id}`);
        }
      } catch (err) {
        if (next && err?.status === 409) {
          setOn(true);
        } else {
          setOn(prev);
          onError?.(err?.message || "Gagal memperbarui simpanan.");
        }
      } finally {
        busyRef.current = false;
        setPending(null);
      }
    });

  const busy = pending !== null;
  const text =
    pending === "save"
      ? "Menyimpan..."
      : pending === "remove"
        ? "Menghapus..."
        : on
          ? "Tersimpan"
          : label;

  if (!user) return null;

  return (
    <button
      type="button"
      className="act-btn"
      aria-pressed={on}
      aria-busy={busy}
      disabled={busy}
      onClick={toggle}
      aria-label={
        pending === "save"
          ? "Menyimpan..."
          : pending === "remove"
            ? "Menghapus..."
            : on
              ? "Hapus dari simpanan"
              : "Simpan"
      }
    >
      <Icon n="mark" />
      {(label || busy) && <span>{text}</span>}
    </button>
  );
}
