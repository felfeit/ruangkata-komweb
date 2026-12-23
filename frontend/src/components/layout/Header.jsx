import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import SearchBox from "../SearchBox";
import { useAuth } from "../../features/auth/AuthContext";
import { Icon } from "../ui/Icon";
import { Avatar } from "../ui/Avatar";

export function Logo() {
  return (
    <Link to="/" className="logo">
      <i>R</i>
      <span>RuangKata</span>
    </Link>
  );
}

export function Header() {
  const { user, ready, logout } = useAuth();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);

  if (pathname.startsWith("/tulis")) return null;
  const authPage =
    pathname === "/masuk" ||
    pathname === "/daftar" ||
    pathname === "/profil/edit";
  if (authPage || !ready) {
    return (
      <header className={`hdr${authPage ? " auth" : ""}`}>
        <div className="wrap nav">
          <Logo />
        </div>
      </header>
    );
  }

  if (!user) {
    return (
      <header className="hdr">
        <div className="wrap nav">
          <Logo />
          <SearchBox />
          <nav className="links">
            <Link className="textlink" to="/masuk">
              Masuk
            </Link>
            <Link className="btn" to="/daftar">
              Mulai Menulis
            </Link>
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
          <NavLink to="/" end>
            Beranda
          </NavLink>
          <NavLink to="/jelajah">Jelajah</NavLink>
          <Link to="/tulis" className="btn">
            <Icon n="pen" />
            Menulis
          </Link>
          <div className="menuwrap">
            <button
              className="avbtn"
              onClick={() => setMenu(!menu)}
              aria-label="Menu akun"
              aria-expanded={menu}
            >
              <Avatar
                name={user.name || user.username}
                size={36}
                src={user.profileImageUrl}
              />
            </button>
            {menu && (
              <div className="menu" onClick={() => setMenu(false)}>
                <Link className="mobonly" to="/">
                  Beranda
                </Link>
                <Link className="mobonly" to="/jelajah">
                  Jelajah
                </Link>
                <Link to={`/u/${user.username}`}>Profil Saya</Link>
                <Link to="/saya">Tulisan Saya</Link>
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
