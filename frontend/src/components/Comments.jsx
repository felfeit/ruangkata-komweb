import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { del, get, post, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Notice } from "./ui";
import { timeAgo } from "../lib/utils";

const EDIT_MS = 15 * 60 * 1000; // aturan backend; di sini hanya untuk UX, backend tetap yang menentukan

export default function Comments({ articleId, onTotal }) {
  const { user } = useAuth();
  const loc = useLocation();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback((p) =>
    get(`/comments/articles/${articleId}?page=${p}&limit=10`)
      .then((j) => {
        setItems((prev) => (p === 1 ? j.data : [...prev, ...j.data]));
        setTotal(j.pagination.total); setPages(j.pagination.totalPages);
        onTotal?.(j.pagination.total);
      })
      .catch((e) => setError(e.message)), [articleId, onTotal]);
  useEffect(() => { setPage(1); load(1); }, [load, user?.id]);

  const run = async (fn) => { setError(""); try { await fn(); } catch (e) { setError(e.message); } };
  const reload = async () => { setPage(1); await load(1); };
  const add = (e) => { e.preventDefault(); run(async () => { await post(`/comments/articles/${articleId}`, { content: text.trim() }); setText(""); await reload(); }); };
  const save = () => run(async () => { await put(`/comments/${editing.id}`, { content: editing.text.trim() }); setEditing(null); await reload(); });
  const remove = (id) => confirm("Hapus komentar ini?") && run(async () => {
    await del(`/comments/${id}`);
    setItems((p) => p.filter((c) => c.id !== id));
    setTotal((n) => Math.max(0, n - 1)); onTotal?.((n) => Math.max(0, n - 1));
  });
  const canEdit = (c) => user?.id === c.userId && Date.now() - new Date(c.createdAt) < EDIT_MS;

  return (
    <section className="comments" id="komentar">
      <h2>Komentar ({total})</h2>
      <Notice>{error}</Notice>
      {user ? (
        <form className="cbox" onSubmit={add}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={3} placeholder="Bagikan pendapatmu…" aria-label="Komentar" />
          <button className="btn" disabled={!text.trim()}>Kirim</button>
        </form>
      ) : <p className="muted small"><Link to="/masuk" state={{ from: loc.pathname }}>Masuk</Link> untuk ikut berkomentar.</p>}
      {items.length === 0 && <p className="empty">Belum ada komentar.</p>}
      {items.map((c) => (
        <div className="cmt" key={c.id}>
          <Avatar name={c.author?.name} size={32} />
          <div className="cbody">
            <div className="chead"><b>{c.author?.name}</b><span>{timeAgo(c.createdAt)}</span></div>
            {editing?.id === c.id ? (
              <>
                <textarea className="cedit" value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} maxLength={5000} rows={3} />
                <div className="row small"><button className="btn" onClick={save} disabled={!editing.text.trim()}>Simpan</button><button className="btn ghost" onClick={() => setEditing(null)}>Batal</button></div>
              </>
            ) : <p className="ctext">{c.content}</p>}
            {user?.id === c.userId && editing?.id !== c.id && (
              <div className="row small">
                {canEdit(c) && <button className="link" onClick={() => setEditing({ id: c.id, text: c.content })}>Edit</button>}
                <button className="link" onClick={() => remove(c.id)}>Hapus</button>
              </div>
            )}
          </div>
        </div>
      ))}
      {page < pages && <button className="more" onClick={() => { setPage(page + 1); load(page + 1); }}>Muat komentar lainnya</button>}
    </section>
  );
}