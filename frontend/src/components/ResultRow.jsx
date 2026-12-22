import { Link } from "react-router-dom";
import { Icon, thumbStyle } from "./ui";
import { dateEn, excerpt, fmt } from "../lib/utils";

// Baris artikel ringkas yang dipakai halaman hasil pencarian dan halaman profil.
export default function ResultRow({ a, to, stats = true }) {
  return (
    <article className="rrow">
      <div className="rm">
        <h3><Link to={to || `/artikel/${a.slug}`}>{a.title}</Link></h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown, 140)}</p>
        <div className="meta">
          <span>{dateEn(a.publishedAt || a.createdAt)}</span>
          {stats && (
            <>
              <span className="act-btn"><Icon n="heart" s={13} />{fmt(a.likeCount || 0)}</span>
              <span className="act-btn"><Icon n="chat" s={13} />{a.commentCount ?? 0}</span>
            </>
          )}
        </div>
      </div>
      {a.coverImageUrl
        ? <img className="rthumb" src={a.coverImageUrl} alt="" />
        : <div className="rthumb" style={thumbStyle(a.id)} aria-hidden="true" />}
    </article>
  );
}