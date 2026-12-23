import { useEffect, useRef, useState } from "react";
import { del, get, post } from "../../lib/api";
import { useAuth } from "../auth/AuthContext";
import { Icon } from "../../components/ui";
import { fmt } from "../../lib/utils";
import { useGate } from "./useGate";

export function LikeButton({ article, onError }) {
  const { user, ready } = useAuth();
  const gate = useGate();
  const [on, setOn] = useState(!!article.likedByMe);
  const [count, setCount] = useState(article.likeCount ?? 0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    setCount(article.likeCount ?? 0);
  }, [article?.id, article?.likeCount]);

  useEffect(() => {
    if (!ready) return;
    if (!user || !article?.id) {
      setOn(false);
      return;
    }
    if (typeof article.likedByMe === "boolean") {
      setOn(article.likedByMe);
      return;
    }
    let off = false;
    get(`/likes/articles/${article.id}/me`)
      .then((j) => {
        if (!off && typeof j?.data?.isLiked === "boolean") {
          setOn(j.data.isLiked);
        }
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [article?.id, article?.likedByMe, user?.id, ready]);

  const toggle = () =>
    gate(async () => {
      if (busyRef.current || !article?.id) return;
      const prevOn = on;
      const prevCount = count;
      const nextOn = !on;
      const nextCount = Math.max(0, prevCount + (nextOn ? 1 : -1));
      setOn(nextOn);
      setCount(nextCount);
      busyRef.current = true;
      setBusy(true);
      onError?.("");
      try {
        if (nextOn) {
          await post(`/likes/articles/${article.id}`);
        } else {
          await del(`/likes/articles/${article.id}`);
        }
      } catch (err) {
        if (nextOn && err?.status === 409) {
          setOn(true);
          try {
            const c = await get(`/likes/articles/${article.id}`);
            setCount(
              typeof c?.data?.totalLikes === "number"
                ? c.data.totalLikes
                : prevCount,
            );
          } catch {
            setCount(prevCount);
          }
        } else {
          setOn(prevOn);
          setCount(prevCount);
          onError?.(err?.message || "Gagal memperbarui suka.");
        }
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    });

  if (!user) {
    return (
      <span className="act-btn" aria-label={`${fmt(count)} suka`}>
        <Icon n="heart" />
        <span>{fmt(count)}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      className="act-btn"
      aria-pressed={on}
      aria-busy={busy}
      disabled={busy}
      onClick={toggle}
      aria-label={on ? "Batal suka" : "Suka"}
    >
      <Icon n="heart" />
      <span>{fmt(count)}</span>
    </button>
  );
}
