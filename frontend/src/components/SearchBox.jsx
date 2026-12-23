import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { searchAll } from "../lib/search";
import { Icon } from "./ui";
import SearchDropdown from "../features/search/SearchDropdown";

const MAX_PREVIEW = 3;
const DEBOUNCE_MS = 400;

export default function SearchBox() {
  const nav = useNavigate();
  const loc = useLocation();
  const listId = useId();
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | ok | error
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onMouseDown = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setRes(null);
      setError("");
      setStatus("idle");
      setOpen(false);
      return;
    }

    const controller = new AbortController();
    setStatus("loading");
    setError("");
    setRes(null);

    const timer = setTimeout(() => {
      searchAll(term, { signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return;
          setRes(data);
          setStatus("ok");
        })
        .catch((err) => {
          if (controller.signal.aborted || err?.name === "AbortError") return;
          setRes(null);
          setError(err?.message || "Gagal memuat hasil pencarian.");
          setStatus("error");
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  const term = q.trim();
  const go = (path) => {
    setOpen(false);
    nav(path);
  };
  const submit = (e) => {
    e.preventDefault();
    if (term) go(`/cari?q=${encodeURIComponent(term)}`);
  };

  const articles = (res?.articles || []).slice(0, MAX_PREVIEW);
  const users = (res?.users || []).slice(0, MAX_PREVIEW);
  const topics = (res?.topics || []).slice(0, MAX_PREVIEW);
  const showDropdown = open && Boolean(term) && status !== "idle";

  return (
    <div className="sbwrap" ref={box}>
      <form className="search" onSubmit={submit} role="search">
        <Icon n="search" />
        <input
          ref={input}
          value={q}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Cari artikel, penulis, topik"
          onChange={(e) => {
            const val = e.target.value;
            setQ(val);
            setOpen(Boolean(val.trim()));
          }}
          onFocus={() => {
            if (term) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Cari artikel, penulis, topik…"
          autoComplete="off"
        />
        <kbd>⌘K</kbd>
      </form>
      {showDropdown && (
        <SearchDropdown
          listId={listId}
          status={status}
          error={error}
          term={term}
          articles={articles}
          users={users}
          topics={topics}
          onSelect={go}
        />
      )}
    </div>
  );
}
