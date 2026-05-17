import { useState, useEffect } from "react"
import { useParams, Link, useNavigate } from "react-router-dom"
import { ArrowLeft, Heart, Share2, Download } from "lucide-react"
import { Button } from "../components/ui/button"
import { Badge } from "../components/ui/badge"
import { supabase } from "../lib/supabase"
import { useAuth } from "../contexts/AuthContext"
import { trackEvent } from "../lib/analytics"

export default function ArtworkDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [artwork, setArtwork] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isSaved, setIsSaved] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [heartAnimate, setHeartAnimate] = useState(false)

  useEffect(() => {
    async function fetchArtwork() {
      setLoading(true)
      setError(null)
      const { data, error: fetchError } = await supabase
        .from("artworks")
        .select("*, academies(name)")
        .eq("id", id)
        .single()

      if (fetchError) {
        setError("작품을 찾을 수 없습니다.")
      } else {
        setArtwork(data)
        trackEvent("artwork_view", {
          artwork_id: data.id,
          university: data.university,
          art_type: data.art_type,
          year: data.year,
        })
      }
      setLoading(false)
    }
    fetchArtwork()
  }, [id])

  useEffect(() => {
    if (!user || !id) {
      setIsSaved(false)
      return
    }
    let cancelled = false
    supabase
      .from("saved_items")
      .select("id")
      .eq("user_id", user.id)
      .eq("artwork_id", id)
      .maybeSingle()
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          console.error("saved_items 조회 실패", fetchError)
          return
        }
        setIsSaved(!!data)
      })
    return () => {
      cancelled = true
    }
  }, [user, id])

  async function handleToggleSave() {
    if (!user) {
      navigate("/login")
      return
    }
    if (isPending) return

    const wasSaved = isSaved
    setIsPending(true)
    setHeartAnimate(true)
    setTimeout(() => setHeartAnimate(false), 350)
    setIsSaved(!wasSaved)

    const { error: mutateError } = wasSaved
      ? await supabase
          .from("saved_items")
          .delete()
          .eq("user_id", user.id)
          .eq("artwork_id", id)
      : await supabase
          .from("saved_items")
          .insert({ user_id: user.id, artwork_id: Number(id) })

    if (mutateError) {
      console.error("saved_items 토글 실패", mutateError)
      setIsSaved(wasSaved)
    } else {
      trackEvent(wasSaved ? "artwork_unsave" : "artwork_save", {
        artwork_id: Number(id),
        source: "detail_page",
      })
    }
    setIsPending(false)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="w-full bg-white border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-gray-500 hover:text-gray-900 transition text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">갤러리로 돌아가기</span>
          </Link>
          <Link to="/">
            <span className="text-xl italic text-[#195AE6]">
              <span className="font-medium">Art</span>
              <span className="font-extrabold">PREP</span>
            </span>
          </Link>
          <div className="w-16" />
        </div>
      </header>

      {loading ? (
        <main className="max-w-5xl mx-auto px-4 py-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex flex-col md:flex-row min-h-[60vh]">
              <div className="md:w-3/5 skeleton min-h-64" />
              <div className="md:w-2/5 p-6 space-y-4">
                <div className="flex gap-2">
                  <div className="skeleton h-8 w-16 rounded-md" />
                  <div className="skeleton h-8 w-8 rounded-md" />
                  <div className="skeleton h-8 w-8 rounded-md" />
                </div>
                <div className="skeleton h-6 w-2/3 rounded" />
                <div className="skeleton h-4 w-full rounded" />
                <div className="skeleton h-4 w-full rounded" />
                <div className="skeleton h-4 w-3/4 rounded" />
                <div className="space-y-3 mt-6">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="skeleton h-4 w-20 rounded" />
                      <div className="skeleton h-4 w-32 rounded" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-24 text-gray-400">
          <p className="text-lg font-medium">{error}</p>
          <Link to="/" className="text-sm mt-3 text-gray-900 hover:underline">
            홈으로 돌아가기
          </Link>
        </div>
      ) : (
        <main className="max-w-5xl mx-auto px-4 py-8">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex flex-col md:flex-row min-h-[60vh]">
              <div className="md:w-3/5 bg-gray-100 flex items-center justify-center min-h-64">
                <img
                  src={artwork.image_url}
                  alt={artwork.title}
                  className="w-full h-full object-contain max-h-[80vh]"
                />
              </div>

              <div className="md:w-2/5 flex flex-col p-6 overflow-y-auto">
                <div className="flex items-center gap-2 mb-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleToggleSave}
                    disabled={isPending}
                    aria-pressed={isSaved}
                    aria-label={isSaved ? "저장 해제" : "저장"}
                    className={`gap-1.5 ${isSaved ? "border-red-300 text-red-500" : ""}`}
                  >
                    <Heart className={`w-4 h-4 ${isSaved ? "fill-red-500 text-red-500" : ""} ${heartAnimate ? "heart-pop" : ""}`} />
                    {isSaved ? "저장됨" : "저장"}
                  </Button>
                  <Button variant="ghost" size="icon" title="공유">
                    <Share2 className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="다운로드">
                    <Download className="w-4 h-4" />
                  </Button>
                </div>

                <h1 className="text-xl font-bold text-gray-900 mb-3">{artwork.title}</h1>
                <p className="text-sm text-gray-600 mb-6 leading-relaxed">{artwork.description}</p>

                <div className="space-y-3 mb-6">
                  <InfoRow label="대학교" value={artwork.university} />
                  <InfoRow label="전형 유형" value={artwork.art_type} />
                  <InfoRow label="출제 연도" value={`${artwork.year}년`} />
                  <InfoRow label="학생 구분" value={artwork.academy_type} />
                  {artwork.academies?.name && (
                    <InfoRow label="학원" value={artwork.academies.name} />
                  )}
                </div>

                {artwork.tags && artwork.tags.length > 0 && (
                  <div>
                    <p className="text-xs text-gray-500 mb-2 font-medium">태그</p>
                    <div className="flex flex-wrap gap-1.5">
                      {artwork.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs cursor-pointer hover:bg-gray-200">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  )
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-500 w-20 shrink-0">{label}</span>
      <span className="text-sm text-gray-900 font-medium">{value}</span>
    </div>
  )
}
