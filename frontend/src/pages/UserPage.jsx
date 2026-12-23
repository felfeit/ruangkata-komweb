import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Icon, Notice } from "../components/ui";
import ResultRow from "../components/ResultRow";
import { ProfileSkeleton, SearchResultSkeleton } from "../components/Skeleton";

// Kontrak profil (usulan, belum ada di docs/07):
//  GET /users/:username          -> id, name, username, bio,
//                                   publishedCount, dan (khusus pemilik) draftCount, savedCount
//  GET /users/:username/articles -> artikel terbit milik user (paginasi)
//  PUT /users/me                 -> { name, bio }
// Draft memakai GET /articles/my?status=DRAFT dan simpanan memakai GET /bookmarks (hanya untuk pemilik).
export default function UserPage() {
  const { username } = useParams();
  const { user, ready } = useAuth();
  const [p, setP] = useState(null);
  const [tab, setTab] = useState("published");
  const [items, setItems] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [tabError, setTabError] = useState("");
  const own = !!user && !!p && user.id === p.id;

  const loadProfile = useCallback(
    () =>
      get(`/users/${username}`)
        .then((j) => setP(j.data))
        .catch((e) =>
          setProfileError(
            e.status === 404 ? "Pengguna tidak ditemukan." : e.message,
          ),
        ),
    [username],
  );

  useEffect(() => {
    if (!ready) return;
    setP(null);
    setTab("published");
    setProfileError("");
    setTabError("");
    loadProfile();
  }, [username, ready, user?.id, loadProfile]);

  useEffect(() => {
    if (!p) return;
    const t = own ? tab : "published";
    const path =
      t === "draft"
        ? "/articles/my?status=DRAFT&limit=50"
        : t === "saved"
          ? "/bookmarks/my?limit=50"
          : `/users/${p.username}/articles?limit=50`;
    let off = false;
    setItems(null);
    setTabError("");
    get(path)
      .then((j) => {
        if (off) return;
        const raw = Array.isArray(j?.data) ? j.data : [];
        setItems(
          t === "saved" ? raw.map((b) => b.article || b).filter(Boolean) : raw,
        );
      })
      .catch((e) => {
        if (!off) setTabError(e.message);
      });
    return () => {
      off = true;
    };
  }, [p?.id, tab, own]);

  const selectTab = (k) => {
    if (k === tab) return;
    setTabError("");
    setItems(null);
    setTab(k);
  };

  if (profileError && !p)
    return (
      <main className="prof">
        <Notice>{profileError}</Notice>
        <Link to="/">Kembali ke beranda</Link>
      </main>
    );
  if (!p)
    return (
      <main className="prof">
        <ProfileSkeleton />
      </main>
    );

  const tabs = [["published", "Terbit", p.publishedCount]];
  if (own)
    tabs.push(
      ["draft", "Draft", p.draftCount],
      ["saved", "Disimpan", p.savedCount],
    );
  const active = own ? tab : "published";

  return (
    <main className="prof">
      <div className="phead">
        <div>
          <h1>{p.name}</h1>
          <div className="puser">@{p.username}</div>
          {p.bio && <p className="pbio">{p.bio}</p>}
        </div>
        <Avatar name={p.name} size={108} src={p.profileImageUrl} />
      </div>
      {own && (
        <div className="pbtns">
          <Link className="btn" to="/tulis">
            <Icon n="pen" />
            Tulis Artikel
          </Link>
          <Link className="btn soft" to="/profil/edit">
            Edit Profil
          </Link>
        </div>
      )}
      <div className="ptabs" role="tablist">
        {tabs.map(([k, l, n]) => (
          <button
            key={k}
            role="tab"
            aria-selected={active === k}
            onClick={() => selectTab(k)}
          >
            {l}
            {n != null && <span>{n}</span>}
          </button>
        ))}
      </div>
      <Notice>{tabError}</Notice>
      {!items && !tabError && <SearchResultSkeleton count={3} />}
      {items?.length === 0 && (
        <p className="empty">
          {active === "draft"
            ? "Belum ada draft."
            : active === "saved"
              ? "Belum ada artikel tersimpan."
              : "Belum ada artikel terbit."}
        </p>
      )}
      {items?.map((a) => (
        <ResultRow
          key={a.id}
          a={a}
          to={active === "draft" ? `/tulis/${a.id}` : undefined}
          stats={active !== "draft"}
        />
      ))}
    </main>
  );
}
