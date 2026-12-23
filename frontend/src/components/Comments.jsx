import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { del, get, post, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Notice } from "./ui";
import CommentItem from "../features/comments/CommentItem";

const EDIT_MS = 15 * 60 * 1000;

export default function Comments({ articleId, onTotal }) {
  const { user } = useAuth();
  const loc = useLocation();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(null);
  const busyRef = useRef(false);
  const [error, setError] = useState("");

  const load = useCallback(
    (p) =>
      get(`/comments/articles/${articleId}?page=${p}&limit=10`)
        .then((j) => {
          setItems((prev) => (p === 1 ? j.data : [...prev, ...j.data]));
          setTotal(j.pagination.total);
          setPages(j.pagination.totalPages);
          onTotal?.(j.pagination.total);
        })
        .catch((e) => setError(e.message)),
    [articleId, onTotal],
  );

  useEffect(() => {
    setPage(1);
    load(1);
  }, [load, user?.id]);

  const run = async (kind, fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  };

  const reload = async () => {
    setPage(1);
    await load(1);
  };

  const add = (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    run("add", async () => {
      await post(`/comments/articles/${articleId}`, { content });
      setText("");
      await reload();
    });
  };

  const save = () => {
    const content = editing?.text?.trim();
    if (!content) return;
    run("save", async () => {
      await put(`/comments/${editing.id}`, { content });
      setEditing(null);
      await reload();
    });
  };

  const remove = (id) => {
    if (busyRef.current) return;
    if (!confirm("Hapus komentar ini?")) return;
    run(`remove:${id}`, async () => {
      await del(`/comments/${id}`);
      setItems((p) => p.filter((c) => c.id !== id));
      setTotal((n) => Math.max(0, n - 1));
      onTotal?.((n) => Math.max(0, n - 1));
    });
  };

  const canEdit = (c) =>
    user?.id === c.userId && Date.now() - new Date(c.createdAt) < EDIT_MS;

  return (
    <section className="comments" id="komentar">
      <h2>Komentar ({total})</h2>
      <Notice>{error}</Notice>
      {user ? (
        <form className="cbox" onSubmit={add}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={5000}
            rows={3}
            disabled={busy === "add"}
            placeholder="Bagikan pendapatmu…"
            aria-label="Komentar"
          />
          <button className="btn" disabled={busy !== null || !text.trim()}>
            {busy === "add" ? "Mengirim…" : "Kirim"}
          </button>
        </form>
      ) : (
        <p className="muted small">
          <Link to="/masuk" state={{ from: loc.pathname }}>
            Masuk
          </Link>{" "}
          untuk ikut berkomentar.
        </p>
      )}
      {items.length === 0 && <p className="empty">Belum ada komentar.</p>}
      {items.map((c) => (
        <CommentItem
          key={c.id}
          comment={c}
          userId={user?.id}
          canEdit={canEdit(c)}
          editing={editing}
          busy={busy}
          onStartEdit={(item) =>
            setEditing({ id: item.id, text: item.content })
          }
          onChangeEdit={(val) => setEditing((prev) => ({ ...prev, text: val }))}
          onSaveEdit={save}
          onCancelEdit={() => setEditing(null)}
          onRemove={remove}
        />
      ))}
      {page < pages && (
        <button
          className="more"
          onClick={() => {
            setPage(page + 1);
            load(page + 1);
          }}
        >
          Muat komentar lainnya
        </button>
      )}
    </section>
  );
}
