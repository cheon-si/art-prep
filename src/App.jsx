import { useEffect } from "react"
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom"
import { AuthProvider, useAuth } from "./contexts/AuthContext"
import { trackPageView, setUserId } from "./lib/analytics"
import HomePage from "./pages/HomePage"
import ArtworkDetailPage from "./pages/ArtworkDetailPage"
import SignupPage from "./pages/SignupPage"
import LoginPage from "./pages/LoginPage"
import SavedPage from "./pages/SavedPage"
import MyUploadsPage from "./pages/MyUploadsPage"

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" })
  }, [pathname])
  return null
}

// SPA에서 라우트 변경 시 GA page_view 수동 전송
function GAPageTracker() {
  const { pathname } = useLocation()
  useEffect(() => {
    trackPageView(pathname, document.title)
  }, [pathname])
  return null
}

// 로그인 상태 바뀌면 GA에 user_id 세팅 (크로스 디바이스 통합 분석용)
function GAUserTracker() {
  const { user } = useAuth()
  useEffect(() => {
    setUserId(user?.id ?? null)
  }, [user])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <GAPageTracker />
        <GAUserTracker />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/artwork/:id" element={<ArtworkDetailPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/my-uploads" element={<MyUploadsPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
