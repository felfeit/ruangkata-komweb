import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { Header } from "./components/ui";
import HomePage from "./pages/HomePage";
import AuthPage from "./pages/AuthPage";
import ArticlePage from "./pages/ArticlePage";
import MyArticlesPage from "./pages/MyArticlesPage";
import BookmarksPage from "./pages/BookmarksPage";
import SearchPage from "./pages/SearchPage";
import UserPage from "./pages/UserPage";
import ExplorePage from "./pages/ExplorePage";
import EditProfilePage from "./pages/EditProfilePage";

const EditorPage = lazy(() => import("./pages/EditorPage"));

function Private({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready)
    return (
      <main className="wrap">
        <p className="empty">Memuat…</p>
      </main>
    );
  return user ? (
    children
  ) : (
    <Navigate to="/masuk" state={{ from: loc.pathname }} replace />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Header />
      <Suspense
        fallback={
          <main className="wrap">
            <p className="empty">Memuat editor…</p>
          </main>
        }
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/masuk" element={<AuthPage mode="login" />} />
          <Route path="/daftar" element={<AuthPage mode="register" />} />
          <Route path="/artikel/:slug" element={<ArticlePage />} />
          <Route
            path="/tulis"
            element={
              <Private>
                <EditorPage />
              </Private>
            }
          />
          <Route
            path="/tulis/:id"
            element={
              <Private>
                <EditorPage />
              </Private>
            }
          />
          <Route
            path="/saya"
            element={
              <Private>
                <MyArticlesPage />
              </Private>
            }
          />
          <Route path="/cari" element={<SearchPage />} />
          <Route path="/jelajah" element={<ExplorePage />} />
          <Route
            path="/profil/edit"
            element={
              <Private>
                <EditProfilePage />
              </Private>
            }
          />
          <Route path="/u/:username" element={<UserPage />} />
          <Route
            path="/disimpan"
            element={
              <Private>
                <BookmarksPage />
              </Private>
            }
          />
          <Route
            path="*"
            element={
              <main className="wrap read">
                <p className="empty">Halaman tidak ditemukan.</p>
              </main>
            }
          />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
