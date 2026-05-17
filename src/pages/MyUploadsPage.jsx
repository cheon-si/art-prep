import { useEffect, useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Trash2, Pencil, ImagePlus, Upload } from "lucide-react"
import Header from "../components/Header"
import UploadModal from "../components/UploadModal"
import EditModal from "../components/EditModal"
import { Button } from "../components/ui/button"
import { Badge } from "../components/ui/badge"
import { supabase } from "../lib/supabase"
import { useAuth } from "../contexts/AuthContext"
import { trackEvent } from "../lib/analytics"

const BUCKET = "artwork-images"

export default function MyUploadsPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [artworks, setArtworks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [showUpload, setShowUpload] = useState(false)
  const [editTarget, setEditTarget] = useState(null)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate("/login")
      return
    }
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null)

    supabase
      .from("artworks")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          console.error("내 업로드 조회 실패", fetchError)
          setError("내 업로드 목록을 불러오지 못했습니다.")
          setLoading(false)
          return
        }
        setArtworks(data ?? [])
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, authLoading, navigate])

  async function handleDelete(artwork) {
    if (deletingId) return
    if (!window.confirm(`"${artwork.title}" 작품을 정말 삭제할까요?\n저장한 다른 사용자에게서도 사라집니다.`)) return

    setDeletingId(artwork.id)

    const { error: deleteError } = await supabase
      .from("artworks")
      .delete()
      .eq("id", artwork.id)

    if (deleteError) {
      console.error("artworks DELETE 실패", deleteError)
      alert("삭제에 실패했어요. 잠시 후 다시 시도해 주세요.")
      setDeletingId(null)
      return
    }

    if (artwork.image_path) {
      const { error: removeError } = await supabase.storage
        .from(BUCKET)
        .remove([artwork.image_path])
      if (removeError) {
        console.warn("Storage 파일 정리 실패 (외톨이 파일 가능):", removeError)
      }
    }

    trackEvent("artwork_delete", { artwork_id: artwork.id })

    setArtworks((prev) => prev.filter((a) => a.id !== artwork.id))
    setDeletingId(null)
  }

  return (
    <div className="min-h-screen bg-white">
      <Header
        onSearch={() => {}}
        onUploadClick={() => setShowUpload(true)}
      />
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">내 업로드</h1>
            <p className="text-sm text-gray-400 mt-1">
              {loading ? "불러오는 중…" : `작품 ${artworks.length}개`}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowUpload(true)}
            className="gap-1"
          >
            <Upload className="w-4 h-4" />
            새 작품 올리기
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i}>
                <div className="skeleton w-full aspect-[3/4] rounded-xl" />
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
              <ImagePlus className="w-8 h-8 text-gray-300" />
            </div>
            <p className="text-lg font-medium text-gray-500">아직 올린 작품이 없어요</p>
            <p className="text-sm mt-1 text-gray-400">첫 작품을 올리고 갤러리에서 만나보세요.</p>
            <Button
              variant="default"
              onClick={() => setShowUpload(true)}
              className="mt-6 gap-1.5"
            >
              <Upload className="w-4 h-4" />
              작품 업로드
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {artworks.map((art) => (
              <MyUploadCard
                key={art.id}
                artwork={art}
                isDeleting={deletingId === art.id}
                onClick={() => navigate(`/artwork/${art.id}`)}
                onDelete={() => handleDelete(art)}
                onEdit={() => setEditTarget(art)}
              />
            ))}
          </div>
        )}
      </main>

      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onUploaded={(newArtwork) => {
          if (newArtwork) setArtworks((prev) => [newArtwork, ...prev])
        }}
      />
      <EditModal
        open={!!editTarget}
        artwork={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={(updated) => {
          setArtworks((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
          setEditTarget(null)
        }}
      />
    </div>
  )
}

function MyUploadCard({ artwork, isDeleting, onClick, onDelete, onEdit }) {
  function handleDeleteClick(e) {
    e.stopPropagation()
    if (isDeleting) return
    onDelete()
  }

  function handleEditClick(e) {
    e.stopPropagation()
    if (isDeleting) return
    onEdit()
  }

  return (
    <div
      className={`group relative cursor-pointer rounded-xl overflow-hidden bg-gray-100 transition ${
        isDeleting ? "opacity-50 pointer-events-none" : ""
      }`}
      onClick={onClick}
    >
      <div className="aspect-[3/4] overflow-hidden">
        <img
          src={artwork.image_url}
          alt={artwork.title}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="absolute top-2 right-2 flex gap-1">
        <button
          type="button"
          onClick={handleEditClick}
          disabled={isDeleting}
          aria-label="작품 수정"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-white/90 backdrop-blur shadow-md hover:bg-blue-50 hover:text-blue-500 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleDeleteClick}
          disabled={isDeleting}
          aria-label="작품 삭제"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-white/90 backdrop-blur shadow-md hover:bg-red-50 hover:text-red-500 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 bg-white">
        <p className="text-sm font-medium text-gray-900 line-clamp-1">{artwork.title}</p>
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-gray-500">{artwork.university} · {artwork.year}</p>
          {artwork.art_type && (
            <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
              {artwork.art_type}
            </Badge>
          )}
        </div>
      </div>
    </div>
  )
}
