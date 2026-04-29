import { useEffect, useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Heart } from "lucide-react"
import Header from "../components/Header"
import MasonryGrid from "../components/MasonryGrid"
import { supabase } from "../lib/supabase"
import { useAuth } from "../contexts/AuthContext"

export default function SavedPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [artworks, setArtworks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [savedSet, setSavedSet] = useState(() => new Set())
  const [pendingSet, setPendingSet] = useState(() => new Set())

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate("/login")
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)

    supabase
      .from("saved_items")
      .select("artwork_id, created_at, artworks(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          console.error("저장 목록 조회 실패", fetchError)
          setError("저장 목록을 불러오지 못했습니다.")
          setLoading(false)
          return
        }
        const list = (data ?? [])
          .map((row) => row.artworks)
          .filter(Boolean)
        setArtworks(list)
        setSavedSet(new Set(list.map((a) => a.id)))
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, authLoading, navigate])

  async function handleToggleSave(artworkId) {
    if (!user) {
      navigate("/login")
      return
    }
    if (pendingSet.has(artworkId)) return

    const wasSaved = savedSet.has(artworkId)

    setPendingSet((prev) => {
      const next = new Set(prev)
      next.add(artworkId)
      return next
    })

    if (wasSaved) {
      setSavedSet((prev) => {
        const next = new Set(prev)
        next.delete(artworkId)
        return next
      })
      setArtworks((prev) => prev.filter((a) => a.id !== artworkId))
    } else {
      setSavedSet((prev) => {
        const next = new Set(prev)
        next.add(artworkId)
        return next
      })
    }

    const { error: mutateError } = wasSaved
      ? await supabase
          .from("saved_items")
          .delete()
          .eq("user_id", user.id)
          .eq("artwork_id", artworkId)
      : await supabase
          .from("saved_items")
          .insert({ user_id: user.id, artwork_id: artworkId })

    if (mutateError) {
      console.error("saved_items 토글 실패", mutateError)
      if (wasSaved) {
        const { data } = await supabase
          .from("artworks")
          .select("*")
          .eq("id", artworkId)
          .single()
        if (data) {
          setArtworks((prev) => [data, ...prev])
          setSavedSet((prev) => {
            const next = new Set(prev)
            next.add(artworkId)
            return next
          })
        }
      } else {
        setSavedSet((prev) => {
          const next = new Set(prev)
          next.delete(artworkId)
          return next
        })
      }
    }
    setPendingSet((prev) => {
      const next = new Set(prev)
      next.delete(artworkId)
      return next
    })
  }

  return (
    <div className="min-h-screen bg-white">
      <Header
        onSearch={() => {}}
        onUploadClick={() => {}}
      />
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">저장한 작품</h1>
          <p className="text-sm text-gray-400 mt-1">
            {loading ? "불러오는 중…" : `작품 ${artworks.length}개`}
          </p>
        </div>

        {loading ? (
          <div className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="break-inside-avoid mb-4">
                <div
                  className="skeleton w-full rounded-xl"
                  style={{ height: `${220 + (i % 4) * 60}px` }}
                />
                <div className="p-3 space-y-2">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 text-red-400">
            <p className="text-lg font-medium">{error}</p>
            <p className="text-sm mt-1">잠시 후 다시 시도해 주세요.</p>
          </div>
        ) : artworks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
              <Heart className="w-8 h-8 text-gray-300" />
            </div>
            <p className="text-lg font-medium text-gray-500">아직 저장한 작품이 없어요</p>
            <p className="text-sm mt-1 text-gray-400">갤러리에서 마음에 드는 작품을 저장해보세요.</p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center px-4 py-2 rounded-full bg-gray-900 text-white text-sm hover:bg-gray-700 transition"
            >
              갤러리 둘러보기
            </Link>
          </div>
        ) : (
          <MasonryGrid
            artworks={artworks}
            onCardClick={(artwork) => navigate(`/artwork/${artwork.id}`)}
            savedSet={savedSet}
            pendingSet={pendingSet}
            onToggleSave={handleToggleSave}
          />
        )}
      </main>
    </div>
  )
}
