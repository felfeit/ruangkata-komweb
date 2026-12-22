import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Notice } from "../components/ui";
import ResultRow from "../components/ResultRow";

const TABS = [["articles", "Articles"], ["people", "People"], ["topics", "Topics"]];

function PersonRow({ p }) {
  return (
    <div className="prow">
      <Avatar name={p.name} size={28} />
      <div className="pi">
        <Link className="pn" to={`/u/${p.username}`}>{p.name}</Link>
        <p>{p.bio || `@${p.username}`}</p>
      </div>
    </div>
  );
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const { user, ready } = useAuth();
  const q = params.get("q") || "";
  const tab = TABS.some(([k]) => k === params.get("tab")) ? params.get("tab") : "articles";
  const [res, setRes] = useState(null);
  const [error, setError] = useState("");

  // GET /search belum ada di docs/07: kontrak ini usulan dan perlu disepakati dengan backend.
  useEffect(() => {
    if (!ready || !q) return;
    let off = false;
    setRes(null); setError("");
    get(`/search?q=${encodeURIComponent(q)}&limit=20`)
      .then((j) => { if (!off) setRes(j.data); })
      .catch((e) => { if (!off) setError(e.message); });
    return () => { off = true; };
  }, [q, ready, user?.id]);

  const setTab = (k) => setParams({ q, tab: k });
  const topicsSide = (res?.topics || []).slice(0, 4);
  const peopleSide = (res?.people || []).slice(0, 2);

  return (
    <div className="sr">
      <main className="srmain">
        <h1 className="srh"><span>Results for</span> {q || "…"}</h1>
        <div className="srtabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <Notice>{error}</Notice>
        {!q && <p className="empty">Ketik sesuatu di kolom pencarian.</p>}
        {q && !res && !error && <p className="empty">Searching…</p>}
        {res && tab === "articles" && (res.articles.length ? res.articles.map((a) => <ResultRow key={a.id} a={a} />) : <p className="empty">No articles found.</p>)}
        {res && tab === "people" && (res.people.length ? res.people.map((p) => <PersonRow key={p.id} p={p} />) : <p className="empty">No people found.</p>)}
        {res && tab === "topics" && (
          res.topics.length
            ? <div className="tgrid">{res.topics.map((t) => <Link key={t} to={`/cari?q=${encodeURIComponent(t)}`}>{t}</Link>)}</div>
            : <p className="empty">No topics found.</p>
        )}
      </main>
      <aside className="srside">
        {tab !== "topics" && topicsSide.length > 0 && (
          <section>
            <h3>Topic Matching {q}</h3>
            <div className="sr-chips">{topicsSide.map((t) => <Link key={t} to={`/cari?q=${encodeURIComponent(t)}`}>{t}</Link>)}</div>
            <button className="seeall" onClick={() => setTab("topics")}>See All</button>
          </section>
        )}
        {tab !== "people" && peopleSide.length > 0 && (
          <section>
            <h3>People Matching {q}</h3>
            {peopleSide.map((p) => <PersonRow key={p.id} p={p} />)}
          </section>
        )}
      </aside>
    </div>
  );
}