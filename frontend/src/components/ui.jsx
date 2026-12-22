import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import SearchBox from "./SearchBox";
import { useAuth } from "../features/auth/AuthContext";
import { hue, initials } from "../lib/utils";

const P = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-3.5-3.5",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  mark: "M6 3h12v18l-6-4-6 4z",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  trend: "m3 17 6-6 4 4 8-8M15 7h6v6",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  at: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1",
  mail: "M3 5h18v14H3zM3 7l9 7 9-7",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  spark: "M12 3v6M12 15v6M3 12h6M15 12h6",
  heart: "M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z",
  chat: "M21 12a8 8 0 0 1-11.7 7L3 21l2-5.5A8 8 0 1 1 21 12z",
  plus: "M12 5v14M5 12h14",
  x: "M18 6 6 18M6 6l12 12",
  doc: "M3 5h8v14H3zM13 5h8v14h-8zM15.5 9h3M15.5 12h3",
  folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 12h8M8 15h5",
};
export const Icon = ({ n, s = 16 }) => (
  <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>
);

export const Avatar = ({ name = "?", size = 22 }) => (
  <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(9, size * 0.38), background: `hsl(${hue(name)} 22% 42%)` }}>
    {initials(name)}
  </span>
);

export const Logo = () => <Link to="/" className="logo"><i>R</i><span>RuangKata</span></Link>;
export const thumbStyle = (id) => ({ background: `linear-gradient(135deg, hsl(${hue(id)} 38% 24%), hsl(${(hue(id) + 40) % 360} 45% 62%))` });
export const Notice = ({ children, kind = "err" }) => children ? <div className={`notice ${kind}`} role="alert">{children}</div> : null;

export function Header() {
  const { user, ready, logout } = useAuth();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);

  if (pathname.startsWith("/tulis")) return null; // halaman editor punya top bar sendiri
  const authPage = pathname === "/masuk" || pathname === "/daftar" || pathname === "/profil/edit";  
  if (authPage || !ready) return <header className={`hdr${authPage ? " auth" : ""}`}><div className="wrap nav"><Logo /></div></header>;

  if (!user) {
    return (
      <header className="hdr">
        <div className="wrap nav">
          <Logo />
          <nav className="links">
            <Link className="textlink" to="/masuk">Masuk</Link>
            <Link className="btn" to="/daftar">Mulai Menulis</Link>
          </nav>
        </div>
      </header>
    );
  }

  return (
    <header className="hdr">
      <div className="wrap nav">
        <Logo />
        <SearchBox />
        <nav className="links">
          <NavLink to="/" end>Beranda</NavLink>
          <NavLink to="/jelajah">Jelajah</NavLink>
          <Link to="/tulis" className="btn"><Icon n="pen" />Menulis</Link>
          <div className="menuwrap">
            <button className="avbtn" onClick={() => setMenu(!menu)} aria-label="Menu akun" aria-expanded={menu}><Avatar name={user.name || user.username} size={36} /></button>
            {menu && (
              <div className="menu" onClick={() => setMenu(false)}>
                <Link to={`/u/${user.username}`}>Profil saya</Link>
                <Link to="/saya">Tulisan saya</Link>
                <Link to="/disimpan">Disimpan</Link>
                <button onClick={logout}>Keluar</button>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}