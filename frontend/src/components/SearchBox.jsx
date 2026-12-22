import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get } from "../lib/api";
import { Avatar, Icon } from "./ui";
import { dateEn } from "../lib/utils";

// Kolom cari di navbar + dropdown hasil (Articles, People, Topics).
// GET /search belum ada di docs/07: kontrak ini usulan dan perlu disepakati dengan backend.
export default function SearchBox() {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const input = useRef(null);

  useEffect(() => { // ⌘K / Ctrl+K memfokuskan kolom cari
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => { // klik di luar menutup dropdown
    const c = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", c);
    return () => document.removeEventListener("mousedown", c);
  }, []);
  useEffect(() => { // debounce 250 ms
    const term = q.trim();
    if (!term) { setRes(null); return; }
    let off = false;
    const t = setTimeout(() => {
      get(`/search?q=${encodeURIComponent(term)}&limit=3`)
        .then((j) => { if (!off) setRes(j.data); })
        .catch(() => { if (!off) setRes({ articles: [], people: [], topics: [] }); });
    }, 250);
    return () => { off = true; clearTimeout(t); };
  }, [q]);

  const go = (path) => { setOpen(false); nav(path); };
  const submit = (e) => { e.preventDefault(); const term = q.trim(); if (term) go(`/cari?q=${encodeURIComponent(term)}`); };
  const empty = res && !res.articles.length && !res.people.length && !res.topics.length;

  return (
    <div className="sbwrap" ref={box}>
      <form className="search" onSubmit={submit} role="search">
        <Icon n="search" />
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          placeholder="Cari artikel, penulis, topik…" aria-label="Cari artikel, penulis, topik" autoComplete="off" />
        <kbd>⌘K</kbd>
      </form>
      {open && res && (
        <div className="sbres">
          {empty && <p className="muted">Tidak ada hasil untuk “{q.trim()}”.</p>}
          {res.articles.length > 0 && (
            <section>
              <h4>Articles</h4>
              {res.articles.map((a) => (
                <button key={a.id} className="sbrow" onClick={() => go(`/artikel/${a.slug}`)}>
                  <Icon n="doc" s={26} /><span><b>{a.title}</b><small>{dateEn(a.publishedAt)}</small></span>
                </button>
              ))}
            </section>
          )}
          {res.people.length > 0 && (
            <section>
              <h4>People</h4>
              {res.people.map((p) => (
                <button key={p.id} className="sbrow" onClick={() => go(`/u/${p.username}`)}>
                  <Avatar name={p.name} size={32} /><span><b>{p.name}</b></span>
                </button>
              ))}
            </section>
          )}
          {res.topics.length > 0 && (
            <section>
              <h4>Topics</h4>
              {res.topics.map((t) => (
                <button key={t} className="sbrow" onClick={() => go(`/cari?q=${encodeURIComponent(t)}&tab=topics`)}>
                  <Icon n="folder" s={26} /><span><b>{t}</b></span>
                </button>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}