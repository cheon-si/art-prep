import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { ImageOff } from "lucide-react"
import Header from "../components/Header"
import FilterBar from "../components/FilterBar"
import MasonryGrid from "../components/MasonryGrid"
import UploadModal from "../components/UploadModal"
import { supabase } from "../lib/supabase"
import { useAuth } from "../contexts/AuthContext"

const defaultFilters = {
  university: "전체",
  type: "전체",
  academyType: "전체",
  year: "전체",
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [artworks, setArtworks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(defaultFilters)
  const [searchQuery, setSearchQuery] = useState("")
  const [showUpload, setShowUpload] = useState(false)
  const [savedSet, setSavedSet] = useState(() => new Set())
  const [pendingSet, setPendingSet] = useState(() => new Set())

  useEffect(() => {
    if (!user) {
      setSavedSet(new Set())
      return
    }
    let cancelled = false
    supabase
      .from("saved_items")
      .select("artwork_id")
      .eq("user_id", user.id)
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          console.error("saved_items 조회 실패", fetchError)
          return
        }
        setSavedSet(new Set(data.map((row) => row.artwork_id)))
      })
    return () => {
      cancelled = true
    }
  }, [user])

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
    setSavedSet((prev) => {
      const next = new Set(prev)
      if (wasSaved) next.delete(artworkId)
      else next.add(artworkId)
      return next
    })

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
      setSavedSet((prev) => {
        const next = new Set(prev)
        if (wasSaved) next.add(artworkId)
        else next.delete(artworkId)
        return next
      })
    }
    setPendingSet((prev) => {
      const next = new Set(prev)
      next.delete(artworkId)
      return next
    })
  }

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true)
      setError(null)

      let query = supabase
        .from("artworks")
        .select("*")
        .order("created_at", { ascending: false })

      if (filters.university !== "전체") query = query.eq("university", filters.university)
      if (filters.type !== "전체") query = query.eq("art_type", filters.type)
      if (filters.academyType !== "전체") query = query.eq("academy_type", filters.academyType)
      if (filters.year !== "전체") query = query.eq("year", Number(filters.year))

      if (searchQuery) {
        query = query.or(
          `title.ilike.%${searchQuery}%,university.ilike.%${searchQuery}%,art_type.ilike.%${searchQuery}%`
        )
      }

      const { data, error: fetchError } = await query

      if (fetchError) {
        setError("작품 데이터를 불러오지 못했습니다.")
        console.error(fetchError)
      } else {
        setArtworks(data)
      }
      setLoading(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [filters, searchQuery])

  return (
    <div className="min-h-screen bg-white">
      <Header
        onSearch={setSearchQuery}
        onUploadClick={() => setShowUpload(true)}
      />
      <FilterBar filters={filters} onFilterChange={setFilters} />
      <main className="max-w-7xl mx-auto px-4 py-6">
        {loading ? (
          <div className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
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
        ) : (
          <>
            <p className="text-sm text-gray-400 mb-4">
              작품 {artworks.length}개
            </p>
            {artworks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                  <ImageOff className="w-8 h-8 text-gray-300" />
                </div>
                <p className="text-lg font-medium text-gray-500">검색 결과가 없습니다</p>
                <p className="text-sm mt-1 text-gray-400">다른 검색어나 필터를 시도해 보세요.</p>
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
          </>
        )}
      </main>
      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onUploaded={(newArtwork) => {
          if (newArtwork) setArtworks((prev) => [newArtwork, ...prev])
        }}
      />
    </div>
  )
}
