import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "./ui";
import { excerpt, fmt, formatDate } from "../lib/utils";

// Baris artikel ringkas yang dipakai halaman hasil pencarian dan halaman profil.
export default function ResultRow({ a, to, stats = true }) {
  const [failedCover, setFailedCover] = useState(null);
  const coverUrl =
    typeof a.coverImageUrl === "string" ? a.coverImageUrl.trim() : "";
  const showCover = Boolean(coverUrl) && failedCover !== coverUrl;
  return (
    <article className="rrow">
      <div className="rm">
        <h3>
          <Link to={to || `/artikel/${a.slug}`}>{a.title}</Link>
        </h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown, 140)}</p>
        <div className="meta">
          <span>{formatDate(a.publishedAt || a.createdAt)}</span>
          {stats && (
            <>
              <span className="act-btn">
                <Icon n="heart" s={13} />
                {fmt(a.likeCount || 0)}
              </span>
              <span className="act-btn">
                <Icon n="chat" s={13} />
                {a.commentCount ?? 0}
              </span>
            </>
          )}
        </div>
      </div>
      {showCover && (
        <img
          className="rthumb"
          src={coverUrl}
          alt=""
          onError={() => setFailedCover(coverUrl)}
        />
      )}
    </article>
  );
}
