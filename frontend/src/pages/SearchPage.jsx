import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { searchAll } from "../lib/search";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Notice } from "../components/ui";
import ResultRow from "../components/ResultRow";
import { SearchResultSkeleton } from "../components/Skeleton";

const TABS = [
  ["articles", "Artikel"],
  ["people", "Penulis"],
  ["topics", "Topik"],
];

function PersonRow({ p }) {
  return (
    <div className="prow">
      <Avatar name={p.name || p.username} size={28} src={p.profileImageUrl} />
      <div className="pi">
        <Link className="pn" to={`/u/${p.username}`}>
          {p.name || p.username}
        </Link>
        <p>{p.bio || `@${p.username}`}</p>
      </div>
    </div>
  );
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { user, ready } = useAuth();
  const q = params.get("q") || "";
  const tab = TABS.some(([k]) => k === params.get("tab"))
    ? params.get("tab")
    : "articles";
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !q.trim()) {
      setRes(null);
      setError("");
      return;
    }
    const controller = new AbortController();
    setRes(null);
    setError("");
    searchAll(q, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setRes(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted && e?.name !== "AbortError") {
          setError(e.message);
        }
      });
    return () => controller.abort();
  }, [q, ready, user?.id]);

  const setTab = (k) => setParams({ q, tab: k });
  const topicsSide = (res?.topics || []).slice(0, 4);
  const peopleSide = (res?.users || []).slice(0, 2);

  return (
    <div className="sr">
      <main className="srmain">
        <h1 className="srh">
          <span>Hasil untuk</span> {q || "…"}
        </h1>
        <div className="srtabs" role="tablist">
          {TABS.map(([k, l]) => (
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
        <Notice>{error}</Notice>
        {!q.trim() && (
          <p className="empty">Ketik sesuatu di kolom pencarian.</p>
        )}
        {q.trim() && !res && !error && <SearchResultSkeleton count={4} />}
        {res &&
          tab === "articles" &&
          (res.articles.length ? (
            res.articles.map((a) => <ResultRow key={a.id} a={a} />)
          ) : (
            <p className="empty">Tidak ada artikel ditemukan.</p>
          ))}
        {res &&
          tab === "people" &&
          (res.users.length ? (
            res.users.map((p) => <PersonRow key={p.id} p={p} />)
          ) : (
            <p className="empty">Tidak ada penulis ditemukan.</p>
          ))}
        {res &&
          tab === "topics" &&
          (res.topics.length ? (
            <div className="tgrid">
              {res.topics.map((t) => (
                <Link
                  key={t.id}
                  to={`/jelajah?topicId=${encodeURIComponent(t.id)}`}
                >
                  {t.name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="empty">Tidak ada topik ditemukan.</p>
          ))}
      </main>
      <aside className="srside">
        {tab !== "topics" && topicsSide.length > 0 && (
          <section>
            <h3>Topik yang cocok dengan {q}</h3>
            <div className="sr-chips">
              {topicsSide.map((t) => (
                <Link
                  key={t.id}
                  to={`/jelajah?topicId=${encodeURIComponent(t.id)}`}
                >
                  {t.name}
                </Link>
              ))}
            </div>
            <button className="seeall" onClick={() => setTab("topics")}>
              Lihat semua
            </button>
          </section>
        )}
        {tab !== "people" && peopleSide.length > 0 && (
          <section>
            <h3>Penulis yang cocok dengan {q}</h3>
            {peopleSide.map((p) => (
              <PersonRow key={p.id} p={p} />
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}
