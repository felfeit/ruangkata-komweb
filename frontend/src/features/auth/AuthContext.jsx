import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  post,
  refreshSession,
  setAccessToken,
  setSessionLostHandler,
} from "../../lib/api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

// Kontrak /auth/refresh belum merinci field user; ambil dari response bila ada,
// jika tidak, baca payload JWT access token. Verifikasi dengan respons aktual backend.
function userFromRefresh(data) {
  if (data.user) return data.user;
  try {
    const p = JSON.parse(
      atob(
        data.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"),
      ),
    );
    return {
      id: p.sub || p.id || p.userId,
      username: p.username,
      name: p.name,
      email: p.email,
    };
  } catch {
    return { id: null };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSessionLostHandler(() => setUser(null));
    refreshSession()
      .then((d) => {
        if (d) setUser(userFromRefresh(d));
      })
      .finally(() => setReady(true));
  }, []);

  const finish = useCallback((json) => {
    setAccessToken(json.data.accessToken);
    setUser(json.data.user);
    return json.data.user;
  }, []);

  const login = (identifier, password) =>
    post("/auth/login", { identifier, password }, { auth: false }).then(finish);
  const register = (form) =>
    post("/auth/register", form, { auth: false }).then(finish);
  const logout = async () => {
    try {
      await post("/auth/logout");
    } catch {
      /* aman dipanggil tanpa cookie */
    }
    setAccessToken(null);
    setUser(null);
  };

  const patchUser = (p) => setUser((u) => ({ ...u, ...p }));

  return (
    <Ctx.Provider value={{ user, ready, login, register, logout, patchUser }}>
      {children}
    </Ctx.Provider>
  );
}
