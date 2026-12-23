import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import ArticleCard from "../components/ArticleCard";
import { Notice } from "../components/ui";
import { ArticleListSkeleton } from "../components/Skeleton";

export default function BookmarksPage() {
  const { user, ready } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ready || !user) return;
    let off = false;
    setItems(null);
    setError("");
    get("/bookmarks/my?limit=50")
      .then((j) => {
        if (off) return;
        const list = Array.isArray(j?.data)
          ? j.data.map((b) => b.article || b).filter(Boolean)
          : [];
        setItems(list);
      })
      .catch((e) => {
        if (!off) setError(e.message);
      });
    return () => {
      off = true;
    };
  }, [ready, user?.id]);
  return (
    <main className="wrap guestcol">
      <h1 className="sect">Disimpan</h1>
      <Notice>{error}</Notice>
      {!items && !error && <ArticleListSkeleton count={3} />}
      {items?.length === 0 && (
        <p className="empty">
          Belum ada artikel tersimpan. Buka artikel dan tekan Simpan.{" "}
          <Link to="/">Jelajahi artikel</Link>
        </p>
      )}
      <div className="feed">
        {items?.map((a) => (
          <ArticleCard key={a.id} a={a} />
        ))}
      </div>
    </main>
  );
}
