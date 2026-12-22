import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../lib/api";
import ArticleCard from "../components/ArticleCard";
import { Notice } from "../components/ui";

export default function BookmarksPage() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  // GET /bookmarks belum ada di docs/07: path ini usulan dan perlu disepakati dengan backend.
  useEffect(() => { get("/bookmarks?limit=50").then((j) => setItems(j.data)).catch((e) => setError(e.message)); }, []);
  return (
    <main className="wrap guestcol">
      <h1 className="sect">Disimpan</h1>
      <Notice>{error}</Notice>
      {!items && !error && <p className="empty">Memuat…</p>}
      {items?.length === 0 && <p className="empty">Belum ada artikel tersimpan. Buka artikel dan tekan Simpan. <Link to="/">Jelajahi artikel</Link></p>}
      <div className="feed">{items?.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
    </main>
  );
}