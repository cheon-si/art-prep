import { useState, useRef, useEffect } from "react"
import { Upload } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Button } from "./ui/button"
import { years } from "../data/artworks"
import { supabase } from "../lib/supabase"
import { trackEvent } from "../lib/analytics"

const BUCKET = "artwork-images"
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"]
const MAX_SIZE_BYTES = 5 * 1024 * 1024

export default function EditModal({ open, artwork, onClose, onUpdated }) {
  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [form, setForm] = useState(initForm(null))
  const [options, setOptions] = useState({ university: [], art_type: [], academy_type: [] })
  const [academies, setAcademies] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!artwork) return
    setPreview(artwork.image_url ?? null)
    setFile(null)
    setForm(initForm(artwork))
    setErrorMsg("")
  }, [artwork])

  useEffect(() => {
    supabase
      .from("filter_options")
      .select("category, value")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .then(({ data }) => {
        const grouped = { university: [], art_type: [], academy_type: [] }
        for (const row of data ?? []) {
          if (grouped[row.category]) grouped[row.category].push(row.value)
        }
        setOptions(grouped)
      })

    supabase
      .from("academies")
      .select("*")
      .eq("is_active", true)
      .then(({ data, error }) => {
        if (error) { console.error("academies 불러오기 실패:", error); return }
        setAcademies(data ?? [])
      })
  }, [])

  function handleClose() {
    if (submitting) return
    onClose?.()
  }

  function handleImageChange(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!ALLOWED_MIME.includes(f.type)) { setErrorMsg("JPG, PNG, WebP 형식만 가능합니다."); return }
    if (f.size > MAX_SIZE_BYTES) { setErrorMsg("5MB 이하 이미지만 올릴 수 있어요."); return }
    setErrorMsg("")
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    const title = form.title.trim()
    if (!title) { setErrorMsg("제목을 입력해 주세요."); return }
    if (!form.type || !form.university || !form.academyType) {
      setErrorMsg("전형/대학교/학생 구분을 모두 선택해 주세요.")
      return
    }
    setSubmitting(true)
    setErrorMsg("")

    const oldImagePath = artwork.image_path
    let image_url = artwork.image_url
    let image_path = artwork.image_path

    if (file) {
      const uploaded = await uploadNewImage(file, artwork.user_id)
      if (!uploaded) {
        setErrorMsg("이미지 업로드 실패. 다시 시도해 주세요.")
        setSubmitting(false)
        return
      }
      image_url = uploaded.url
      image_path = uploaded.path
    }

    const tagsArr = form.tags.split(",").map((t) => t.trim()).filter(Boolean)
    const { data: updated, error: updateError } = await supabase
      .from("artworks")
      .update({
        title,
        description: form.description.trim() || null,
        image_url,
        image_path,
        year: Number(form.year),
        art_type: form.type,
        university: form.university,
        academy_type: form.academyType,
        academy_id: form.academyId ? Number(form.academyId) : null,
        tags: tagsArr,
      })
      .eq("id", artwork.id)
      .select()
      .single()

    if (updateError) {
      console.error("artworks UPDATE 실패:", updateError)
      if (file) {
        const { error: removeError } = await supabase.storage.from(BUCKET).remove([image_path])
        if (removeError) console.warn("외톨이 파일 정리 실패:", removeError)
      }
      setErrorMsg("수정 저장에 실패했어요.")
      setSubmitting(false)
      return
    }

    if (file && oldImagePath) {
      const { error: removeOldError } = await supabase.storage.from(BUCKET).remove([oldImagePath])
      if (removeOldError) console.warn("이전 이미지 삭제 실패:", removeOldError)
    }

    trackEvent("artwork_edit", {
      artwork_id: artwork.id,
      image_changed: !!file,
    })

    setSubmitting(false)
    if (typeof onUpdated === "function") onUpdated(updated)
    onClose?.()
  }

  const selectClass =
    "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300 bg-white disabled:bg-gray-50 disabled:text-gray-400"

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) handleClose() }}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <DialogTitle>작품 수정</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col md:flex-row gap-6 p-6 max-h-[75vh] overflow-y-auto">
            <div className="md:w-2/5">
              <label className="block text-xs font-medium text-gray-600 mb-1.5">작품 이미지</label>
              <div
                onClick={() => !submitting && fileInputRef.current?.click()}
                className={`aspect-[3/4] border-2 border-dashed rounded-xl overflow-hidden transition ${
                  submitting
                    ? "border-gray-200 cursor-not-allowed opacity-60"
                    : "border-gray-200 cursor-pointer hover:border-gray-400"
                }`}
              >
                {preview ? (
                  <img src={preview} alt="미리보기" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gray-50 flex items-center justify-center">
                    <p className="text-sm text-gray-400">이미지 클릭해서 변경</p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef} type="file"
                accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={handleImageChange} disabled={submitting}
              />
            </div>

            <div className="md:w-3/5 space-y-4">
              <FormField label="작품 제목" required>
                <input name="title" value={form.title} onChange={handleChange}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300"
                  required maxLength={50} disabled={submitting} />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="출제 연도" required>
                  <select name="year" value={form.year} onChange={handleChange}
                    className={selectClass} disabled={submitting}>
                    {years.filter((y) => y !== "전체").map((y) => (
                      <option key={y} value={y}>{y}년</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="전형 유형" required>
                  <select name="type" value={form.type} onChange={handleChange}
                    className={selectClass} disabled={submitting}>
                    <option value="" disabled>전형 선택</option>
                    {options.art_type.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </FormField>
              </div>

              <FormField label="출제 대학교" required>
                <select name="university" value={form.university} onChange={handleChange}
                  className={selectClass} disabled={submitting}>
                  <option value="" disabled>대학교 선택</option>
                  {options.university.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </FormField>

              <FormField label="학생 구분" required>
                <select name="academyType" value={form.academyType} onChange={handleChange}
                  className={selectClass} disabled={submitting}>
                  <option value="" disabled>학생 구분 선택</option>
                  {options.academy_type.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </FormField>

              <FormField label="학원" optional>
                <select name="academyId" value={form.academyId} onChange={handleChange}
                  className={selectClass} disabled={submitting}>
                  <option value="">학원 미선택</option>
                  {academies.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </FormField>

              <FormField label="태그 (쉼표로 구분)" optional>
                <input name="tags" value={form.tags} onChange={handleChange}
                  placeholder="예: 투명체, 금속, 구"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300"
                  disabled={submitting} />
              </FormField>

              <FormField label="작품 설명" optional>
                <textarea name="description" value={form.description} onChange={handleChange}
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300 resize-none"
                  disabled={submitting} />
              </FormField>

              {errorMsg && (
                <p className="text-sm text-red-500 bg-red-50 border border-red-100 rounded-md px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 px-6 pb-6 pt-2 border-t">
            <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
              취소
            </Button>
            <Button type="submit" className="gap-1.5" disabled={submitting}>
              <Upload className="w-4 h-4" />
              {submitting ? "저장 중..." : "저장"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function initForm(artwork) {
  return {
    title: artwork?.title ?? "",
    year: String(artwork?.year ?? "2024"),
    type: artwork?.art_type ?? "",
    university: artwork?.university ?? "",
    academyType: artwork?.academy_type ?? "",
    academyId: artwork?.academy_id ? String(artwork.academy_id) : "",
    tags: (artwork?.tags ?? []).join(", "),
    description: artwork?.description ?? "",
  }
}

async function uploadNewImage(file, userId) {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type,
  })
  if (error) { console.error("이미지 업로드 실패:", error); return null }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, path }
}

function FormField({ label, required, optional, children }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
        {optional && <span className="text-gray-400 ml-1 font-normal">(선택)</span>}
      </label>
      {children}
    </div>
  )
}
