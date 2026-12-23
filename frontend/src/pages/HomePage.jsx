import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import ArticleCard from "../components/ArticleCard";
import { Avatar, Icon, Notice } from "../components/ui";
import {
  ArticleListSkeleton,
  HeroSkeleton,
  TrendingSkeleton,
} from "../components/Skeleton";
import HeroArticle from "../features/articles/HeroArticle";

const TOPICS = [
  "Teknologi",
  "Budaya",
  "Fiksi",
  "Esai",
  "Produktivitas",
  "Desain",
  "Kesehatan Mental",
  "Sejarah",
];
const byLikes = (a, b) => (b.likeCount || 0) - (a.likeCount || 0);

export default function HomePage() {
  const { user, ready } = useAuth();
  const [params] = useSearchParams();
  const search = params.get("q") || "";
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pg, setPg] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [tab, setTab] = useState("terbaru");
  const uid = user?.id || "";

  useEffect(() => {
    setItems([]);
    setPage(1);
  }, [search, uid]);

  useEffect(() => {
    if (!ready) return;
    let off = false;
    setState("loading");
    setError("");
    const qs = new URLSearchParams({
      page,
      limit: 10,
      ...(search && { search }),
    });
    get(`/articles?${qs}`)
      .then((j) => {
        if (off) return;
        setItems((p) => (page === 1 ? j.data : [...p, ...j.data]));
        setPg(j.pagination);
        setState("ok");
      })
      .catch((e) => {
        if (!off) {
          setError(e.message);
          setState("err");
        }
      });
    return () => {
      off = true;
    };
  }, [page, search, uid, ready]);

  const guest = ready && !user;
  const [top, ...rest] = items;
  const hero = !guest && !search && top;
  const base = hero ? rest : items;
  const list = tab === "populer" ? [...base].sort(byLikes) : base;
  const trending = useMemo(() => [...items].sort(byLikes).slice(0, 4), [items]);
  const authors = useMemo(
    () =>
      [
        ...new Map(
          items.map((a) => {
            const author = a.author || a.user;
            return [author?.id, author];
          }),
        ).values(),
      ]
        .filter((u) => u && u.id !== uid)
        .slice(0, 2),
    [items, uid],
  );

  const feed = (
    <>
      <Notice>{error}</Notice>
      <div className="feed">
        {list.map((a) => (
          <ArticleCard key={a.id} a={a} />
        ))}
      </div>
      {state === "loading" && (
        <ArticleListSkeleton count={items.length ? 2 : 4} />
      )}
      {state === "ok" && items.length === 0 && (
        <p className="empty">
          {search
            ? "Tidak ada artikel yang cocok. Coba kata kunci lain."
            : "Belum ada artikel yang terbit."}
        </p>
      )}
      {state === "ok" && pg && page < pg.totalPages && (
        <button className="more" onClick={() => setPage(page + 1)}>
          Muat lebih banyak cerita
        </button>
      )}
    </>
  );

  if (guest) {
    return (
      <>
        <section className="band">
          <h1>Ruang bebas untuk Setiap Kata.</h1>
          <p>
            Tulis, terbitkan, dan temukan cerita yang menginspirasi di
            RuangKata.
          </p>
          <Link className="btn" to="/daftar">
            Mulai Menulis
          </Link>
        </section>
        <main className="wrap guestcol">
          <h2 className="sect">Artikel Terbaru</h2>
          {feed}
        </main>
      </>
    );
  }

  return (
    <main className="wrap">
      {!guest && !search && state === "loading" && items.length === 0 && (
        <HeroSkeleton />
      )}
      {hero && <HeroArticle article={top} />}
      {search && <h2 className="sect">Hasil untuk “{search}”</h2>}
      <div className="cols">
        <section aria-label="Feed artikel">
          <div className="tabs" role="tablist">
            {[
              ["terbaru", "Terbaru"],
              ["populer", "Populer"],
            ].map(([k, l]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
              >
                {l}
              </button>
            ))}
          </div>
          {feed}
        </section>
        <aside>
          <div className="box">
            <h4>
              <Icon n="trend" />
              Trending
            </h4>
            {state === "loading" && items.length === 0 && (
              <TrendingSkeleton count={4} />
            )}
            {trending.map((a, i) => (
              <Link className="tr" key={a.id} to={`/artikel/${a.slug}`}>
                <em>{String(i + 1).padStart(2, "0")}</em>
                <div>
                  <b>{a.title}</b>
                  <span>{(a.author || a.user)?.name}</span>
                </div>
              </Link>
            ))}
            {state === "ok" && items.length === 0 && (
              <p className="muted">Belum ada artikel.</p>
            )}
            <Link className="green" to="/">
              Lihat semua trending
            </Link>
          </div>
          <div className="box" id="jelajah">
            <h4>Jelajah topik</h4>
            <div className="chips">
              {TOPICS.map((t) => (
                <Link key={t} to={`/?q=${encodeURIComponent(t)}`}>
                  {t}
                </Link>
              ))}
            </div>
          </div>
          {authors.length > 0 && (
            <div className="box">
              <h4>Penulis di RuangKata</h4>
              {authors.map((u) => (
                <Link className="fw" key={u.id} to={`/u/${u.username}`}>
                  <Avatar name={u.name} size={36} />
                  <div>
                    <b>{u.name}</b>
                    <span>@{u.username}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
