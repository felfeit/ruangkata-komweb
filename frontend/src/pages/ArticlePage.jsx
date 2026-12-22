import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { get } from "../lib/api";
import Comments from "../components/Comments";
import { BookmarkButton, LikeButton } from "../components/Actions";
import { Avatar, Icon, Notice } from "../components/ui";
import { formatDate, renderMarkdown } from "../lib/utils";

export default function ArticlePage() {
  const { slug } = useParams();
  const [a, setA] = useState(null);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);
  const { hash } = useLocation();

  const goToComments = () => {
    const box = document.getElementById("komentar");
    box?.scrollIntoView({ behavior: "smooth" });
    box?.querySelector("textarea")?.focus({ preventScroll: true });
  };
  // Link "komentar" dari kartu artikel (#komentar): scroll setelah artikel selesai dimuat.
  useEffect(() => { if (a && hash === "#komentar") goToComments(); }, [a?.id, hash]);
  useEffect(() => {
    setA(null); setError(""); setTotal(0);
    get(`/articles/${slug}`).then((j) => setA(j.data)).catch((e) => setError(e.status === 404 ? "Artikel tidak ditemukan atau belum terbit." : e.message));
  }, [slug]);

  if (error) return <main className="wrap narrow"><Notice>{error}</Notice><Link to="/">Kembali ke beranda</Link></main>;
  if (!a) return <main className="wrap narrow"><p className="empty">Memuat artikel…</p></main>;
  return (
    <main className="wrap narrow" style={{ paddingBottom: 100 }}>
      <article>
        <h1 className="title">{a.title}</h1>
        {a.subtitle && <p className="subtitle">{a.subtitle}</p>}
        <div className="byline">
          <Avatar name={a.user?.name} size={36} />
          <div><b><Link to={`/u/${a.user?.username}`}>{a.user?.name}</Link></b><span>{formatDate(a.publishedAt)}</span></div>
        </div>
        {a.coverImageUrl && <figure className="coverfig"><img src={a.coverImageUrl} alt="" /></figure>}
        <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.contentMarkdown) }} />
        {a.topic && <div className="tags"><span className="tag">{a.topic.name}</span></div>}
      </article>
      <Comments articleId={a.id} onTotal={setTotal} />
      <div className="floatbar">
        <LikeButton key={`l${a.id}`} article={a} />
        <button type="button" className="act-btn" onClick={goToComments} aria-label="Ke kolom komentar">
          <Icon n="chat" /><span>{total}</span>
        </button>
        <BookmarkButton key={`b${a.id}`} article={a} label="Simpan" />
      </div>
    </main>
  );
}