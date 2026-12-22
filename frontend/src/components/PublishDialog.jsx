import { useEffect, useState } from "react";
import { Avatar, Icon, Notice, thumbStyle } from "./ui";
import { excerpt, shortDate } from "../lib/utils";

export default function PublishDialog({ doc, setDoc, user, cover, busy, error, onPublish, onClose }) {
  const [topic, setTopic] = useState("");
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const addTopic = () => {
    const t = topic.trim().slice(0, 30);
    if (t && doc.topics.length < 5 && !doc.topics.includes(t)) setDoc({ ...doc, topics: [...doc.topics, t] });
    setTopic("");
  };
  const name = user?.name || user?.username || "Kamu";

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Article preview">
      <button className="mclose" onClick={onClose} aria-label="Tutup"><Icon n="x" s={22} /></button>
      <div className="mwrap">
        <h2>Article preview</h2>
        <div className="mgrid">
          <div>
            <article className="pcard">
              <div className="pmain">
                <div className="who"><Avatar name={name} size={28} />{name}</div>
                <h3>{doc.title || "Untitled"}</h3>
                <p>{doc.subtitle || excerpt(doc.contentMarkdown, 90)}</p>
                <div className="meta">
                  {doc.topics[0] && <span className="tag">{doc.topics[0]}</span>}
                  <span>{shortDate(new Date().toISOString())}</span>
                  <span className="act-btn"><Icon n="heart" s={14} />0</span>
                  <span className="act-btn"><Icon n="chat" s={14} />0</span>
                  <span className="act"><Icon n="share" /><Icon n="mark" /><Icon n="dots" /></span>
                </div>
              </div>
              {cover ? <img className="thumb" src={cover.url} alt="" /> : <div className="thumb" style={thumbStyle(doc.title || "x")} aria-hidden="true" />}
            </article>

            <label className="fl">Article Title
              <input value={doc.title} maxLength={100} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
              <small>{doc.title.length}/100</small>
            </label>
            <label className="fl">Article Subtitle
              <input value={doc.subtitle} maxLength={140} onChange={(e) => setDoc({ ...doc, subtitle: e.target.value })} />
              <small>{doc.subtitle.length}/140</small>
            </label>
            <p className="note">Note: Changes here will affect how your story appears in public places like the homepage and in subscribers’ inboxes — not the contents of the story itself.</p>
          </div>

          <div>
            <h3 className="mh">Topics</h3>
            <p className="muted small">Add topics to help readers find your article.</p>
            <div className="topics">
              {doc.topics.map((t) => (
                <span className="tag" key={t}>{t}<button onClick={() => setDoc({ ...doc, topics: doc.topics.filter((x) => x !== t) })} aria-label={`Hapus ${t}`}>×</button></span>
              ))}
              <input value={topic} placeholder="Add a topic…" onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTopic(); } }} onBlur={addTopic} />
            </div>
            <Notice>{error}</Notice>
            <button className="btn" disabled={busy} onClick={onPublish}>{busy ? "Publishing…" : "Publish"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}