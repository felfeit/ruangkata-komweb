import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Notice, thumbStyle } from "../components/ui";
import { excerpt, formatDate } from "../lib/utils";

function ExploreCard({ a }) {
  const tag = a.category?.name || a.topics?.[0];
  return (
    <article className="exrow">
      <div className="exm">
        {tag && <span className="tag">{tag}</span>}
        <h3><Link to={`/artikel/${a.slug}`}>{a.title}</Link></h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown)}</p>
        <Link className="exby" to={`/u/${a.user?.username}`}>
          <Avatar name={a.user?.name} size={20} /><b>{a.user?.name}</b><span>{formatDate(a.publishedAt)}</span>
        </Link>
      </div>
      {a.coverImageUrl
        ? <img className="exthumb" src={a.coverImageUrl} alt="" />
        : <div className="exthumb" style={thumbStyle(a.id)} aria-hidden="true" />}
    </article>
  );
}

// Kontrak (usulan, belum ada di docs/07):
//  GET /topics                  -> [{ name, count }] jumlah artikel terbit per topik
//  GET /articles?topic=<nama>   -> filter artikel terbit berdasarkan topik
export default function ExplorePage() {
  const { user, ready } = useAuth();
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState(""); // "" = semua
  const [allTotal, setAllTotal] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pg, setPg] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const uid = user?.id || "";

  useEffect(() => { get("/topics").then((j) => setTopics(j.data)).catch(() => {}); }, []);
  useEffect(() => { setItems([]); setPage(1); }, [topic, uid]);
  useEffect(() => {
    if (!ready) return;
    let off = false;
    setState("loading"); setError("");
    const qs = new URLSearchParams({ page, limit: 10, ...(topic && { topic }) });
    get(`/articles?${qs}`)
      .then((j) => {
        if (off) return;
        setItems((p) => (page === 1 ? j.data : [...p, ...j.data]));
        setPg(j.pagination); setState("ok");
        if (!topic) {
          setAllTotal(j.pagination.total);
          if (page === 1) setAuthors([...new Map(j.data.map((a) => [a.user?.id, a.user])).values()].filter(Boolean).slice(0, 4));
        }
      })
      .catch((e) => { if (!off) { setError(e.message); setState("err"); } });
    return () => { off = true; };
  }, [page, topic, uid, ready]);

  return (
    <main className="wrap">
      <div className="exh">
        <h1>Jelajah RuangKata</h1>
        <p>Temukan Topik, Tulisan dan Penulis Inspiratif</p>
      </div>
      <div className="expills" role="group" aria-label="Filter topik">
        <button aria-pressed={!topic} onClick={() => setTopic("")}>semua <span>({allTotal})</span></button>
        {topics.map((t) => (
          <button key={t.name} aria-pressed={topic === t.name} onClick={() => setTopic(t.name)}>{t.name} <span>({t.count})</span></button>
        ))}
      </div>
      <div className="excols">
        <section>
          <h2 className="exh2">Article Terbaru</h2>
          <Notice>{error}</Notice>
          {items.map((a) => <ExploreCard key={a.id} a={a} />)}
          {state === "loading" && <p className="empty">Memuat artikel…</p>}
          {state === "ok" && items.length === 0 && <p className="empty">Belum ada artikel untuk topik ini.</p>}
          {state === "ok" && pg && page < pg.totalPages && <button className="more" onClick={() => setPage(page + 1)}>Muat lebih banyak cerita</button>}
        </section>
        <aside className="exside">
          <h2 className="exh2">Penulis di RuangKata</h2>
          {authors.map((u) => (
            <Link className="exau" key={u.id} to={`/u/${u.username}`}>
              <Avatar name={u.name} size={44} />
              <div><b>{u.name}</b><small>@{u.username}</small>{u.bio && <p>{u.bio}</p>}</div>
            </Link>
          ))}
        </aside>
      </div>
    </main>
  );
}