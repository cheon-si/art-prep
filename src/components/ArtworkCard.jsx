import { Heart } from "lucide-react"
import { useState } from "react"
import { Badge } from "./ui/badge"
import { trackEvent } from "../lib/analytics"

export default function ArtworkCard({ artwork, onClick, isSaved = false, isPending = false, onToggleSave }) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [heartAnimate, setHeartAnimate] = useState(false)

  function handleSave(e) {
    e.stopPropagation()
    if (isPending) return
    setHeartAnimate(true)
    setTimeout(() => setHeartAnimate(false), 350)
    trackEvent(isSaved ? "artwork_unsave" : "artwork_save", {
      artwork_id: artwork.id,
      source: "card",
    })
    onToggleSave?.(artwork.id)
  }

  return (
    <div
      className="group relative cursor-pointer rounded-xl overflow-hidden bg-gray-100 break-inside-avoid mb-4"
      onClick={() => onClick(artwork)}
    >
      <img
        src={artwork.image_url}
        alt={artwork.title}
        className={`w-full object-cover block transition-all duration-500 group-hover:scale-105 ${
          imageLoaded ? "opacity-100" : "opacity-0"
        }`}
        loading="lazy"
        onLoad={() => setImageLoaded(true)}
      />

      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all duration-300 flex flex-col justify-between p-3">
        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
          <Badge variant="secondary" className="text-xs">
            {artwork.art_type}
          </Badge>
        </div>

        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            aria-pressed={isSaved}
            aria-label={isSaved ? "저장 해제" : "저장"}
            className="flex items-center justify-center bg-white rounded-full w-9 h-9 shadow-md hover:scale-105 transition-transform disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${isSaved ? "fill-red-500 text-red-500" : "text-gray-600"} ${heartAnimate ? "heart-pop" : ""}`}
            />
          </button>
        </div>
      </div>

      <div className="p-3">
        <p className="text-sm font-medium text-gray-900 line-clamp-1">{artwork.title}</p>
        <p className="text-xs text-gray-500 mt-0.5">{artwork.university} · {artwork.year}</p>
      </div>
    </div>
  )
}
