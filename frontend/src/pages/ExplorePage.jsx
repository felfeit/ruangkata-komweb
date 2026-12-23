import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Notice } from "../components/ui";
import {
  AuthorListSkeleton,
  ExploreListSkeleton,
} from "../components/Skeleton";
import ExploreCard from "../features/explore/ExploreCard";

export default function ExplorePage() {
  const { user, ready } = useAuth();
  const [params, setParams] = useSearchParams();
  const [topics, setTopics] = useState([]);
  const topicId = params.get("topicId") || "";
  const [allTotal, setAllTotal] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [authorsState, setAuthorsState] = useState("loading");
  const [authorsError, setAuthorsError] = useState("");
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pg, setPg] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const uid = user?.id || "";

  useEffect(() => {
    let off = false;
    get("/topics")
      .then((j) => {
        if (!off) setTopics(Array.isArray(j?.data) ? j.data : []);
      })
      .catch(() => {
        if (!off) setTopics([]);
      });
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    let off = false;
    setAuthorsState("loading");
    setAuthorsError("");
    get("/users/recommended")
      .then((j) => {
        if (off) return;
        setAuthors(Array.isArray(j?.data) ? j.data : []);
        setAuthorsState("ok");
      })
      .catch((e) => {
        if (!off) {
          setAuthorsError(e.message);
          setAuthorsState("err");
        }
      });
    return () => {
      off = true;
    };
  }, []);

  useEffect(() => {
    setItems([]);
    setPg(null);
    setPage(1);
  }, [uid, topicId]);

  useEffect(() => {
    if (!ready) return;
    let off = false;
    setState("loading");
    setError("");
    const qs = new URLSearchParams({ page: String(page), limit: "10" });
    if (topicId) qs.set("topicId", topicId);
    get(`/articles?${qs}`)
      .then((j) => {
        if (off) return;
        const list = Array.isArray(j?.data) ? j.data : [];
        setItems((p) => (page === 1 ? list : [...p, ...list]));
        setPg(j?.pagination || null);
        setState("ok");
        if (!topicId && typeof j?.pagination?.total === "number") {
          setAllTotal(j.pagination.total);
        }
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
  }, [page, topicId, uid, ready]);

  const selectTopic = (nextId) => {
    if (nextId === topicId) return;
    setItems([]);
    setPg(null);
    setPage(1);
    setParams(nextId ? { topicId: nextId } : {});
  };

  return (
    <main className="wrap">
      <div className="exh">
        <h1>Jelajah RuangKata</h1>
        <p>Temukan topik, tulisan, dan penulis inspiratif</p>
      </div>
      <div className="expills" role="group" aria-label="Filter topik">
        <button aria-pressed={!topicId} onClick={() => selectTopic("")}>
          Semua <span>({allTotal})</span>
        </button>
        {topics.map((t) => (
          <button
            key={t.id}
            aria-pressed={topicId === t.id}
            onClick={() => selectTopic(t.id)}
          >
            {t.name} <span>({t.publishedArticleCount ?? 0})</span>
          </button>
        ))}
      </div>
      <div className="excols">
        <section>
          <h2 className="exh2">Artikel Terbaru</h2>
          <Notice>{error}</Notice>
          {items.map((a) => (
            <ExploreCard key={a.id} a={a} />
          ))}
          {state === "loading" && (
            <ExploreListSkeleton count={items.length ? 2 : 4} />
          )}
          {state === "ok" && items.length === 0 && (
            <p className="empty">
              {topicId
                ? "Belum ada artikel untuk topik ini."
                : "Belum ada artikel."}
            </p>
          )}
          {state === "ok" && pg && page < pg.totalPages && (
            <button className="more" onClick={() => setPage(page + 1)}>
              Muat Lebih Banyak
            </button>
          )}
        </section>
        <aside className="exside">
          <h2 className="exh2">Penulis di RuangKata</h2>
          <Notice>{authorsError}</Notice>
          {authorsState === "loading" && <AuthorListSkeleton count={3} />}
          {authorsState === "ok" && authors.length === 0 && (
            <p className="empty">Belum ada rekomendasi penulis.</p>
          )}
          {authors.map((u) => (
            <Link className="exau" key={u.id} to={`/u/${u.username}`}>
              <Avatar
                name={u.name || u.username}
                size={44}
                src={u.profileImageUrl}
              />
              <div>
                <b>{u.name || u.username}</b>
                <small>@{u.username}</small>
                {u.bio && <p>{u.bio}</p>}
              </div>
            </Link>
          ))}
        </aside>
      </div>
    </main>
  );
}
