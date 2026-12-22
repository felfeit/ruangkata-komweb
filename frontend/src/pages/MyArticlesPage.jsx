import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { del, get, put } from "../lib/api";
import { Notice } from "../components/ui";
import { formatDate } from "../lib/utils";

export default function MyArticlesPage() {
  const [status, setStatus] = useState("");
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const load = () => get(`/articles/my?limit=50${status ? `&status=${status}` : ""}`).then((j) => setItems(j.data)).catch((e) => setError(e.message));
  useEffect(() => { setItems(null); load(); }, [status]); // eslint-disable-line

  const run = async (fn) => { setError(""); try { await fn(); await load(); } catch (e) { setError(e.message); } };
  const toggle = (a) => run(() => put(`/articles/${a.id}`, { status: a.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }));
  const remove = (a) => confirm(`Hapus “${a.title}”? Komentar pada artikel ini ikut terhapus.`) && run(() => del(`/articles/${a.id}`));

  return (
    <main className="wrap">
      <h1 className="sect">Tulisan saya</h1>
      <div className="tabs">
        {[["", "Semua"], ["DRAFT", "Draft"], ["PUBLISHED", "Terbit"]].map(([v, l]) => (
          <button key={v} aria-selected={status === v} onClick={() => setStatus(v)}>{l}</button>
        ))}
      </div>
      <Notice>{error}</Notice>
      {!items && !error && <p className="empty">Memuat…</p>}
      {items?.length === 0 && <p className="empty">Belum ada tulisan. <Link to="/tulis">Mulai menulis</Link></p>}
      {items?.map((a) => (
        <div className="item" key={a.id}>
          <div className="main">
            <h3>{a.status === "PUBLISHED" ? <Link to={`/artikel/${a.slug}`}>{a.title}</Link> : a.title}</h3>
            <div className="meta"><span className="tag">{a.status === "PUBLISHED" ? "Terbit" : "Draft"}</span>{formatDate(a.publishedAt || a.createdAt)}</div>
            <div className="row small">
              <Link className="link" to={`/tulis/${a.id}`}>Edit</Link>
              <button className="link" onClick={() => toggle(a)}>{a.status === "PUBLISHED" ? "Jadikan draft" : "Terbitkan"}</button>
              <button className="link" onClick={() => remove(a)}>Hapus</button>
            </div>
          </div>
        </div>
      ))}
    </main>
  );
}
