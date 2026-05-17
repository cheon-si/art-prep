import { useState, useRef, useEffect } from "react"
import { Upload, ImagePlus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Button } from "./ui/button"
import { years } from "../data/artworks"
import { supabase } from "../lib/supabase"
import { useAuth } from "../contexts/AuthContext"
import { trackEvent } from "../lib/analytics"

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"]
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5MB
const BUCKET = "artwork-images"

export default function UploadModal({ open, onClose, onUploaded }) {
  const { user } = useAuth()
  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [form, setForm] = useState({
    title: "",
    year: "2024",
    type: "",
    university: "",
    academyType: "",
    academyId: "",
    tags: "",
    description: "",
  })
  const [options, setOptions] = useState({ university: [], art_type: [], academy_type: [] })
  const [academies, setAcademies] = useState([])
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const fileInputRef = useRef(null)

  useEffect(() => {
    async function load() {
      setOptionsLoading(true)
      const { data, error } = await supabase
        .from("filter_options")
        .select("category, value")
        .eq("is_active", true)
        .order("display_order", { ascending: true })

      if (error) {
        console.error("filter_options 불러오기 실패:", error)
        setOptionsLoading(false)
        return
      }

      const grouped = { university: [], art_type: [], academy_type: [] }
      for (const row of data ?? []) {
        if (grouped[row.category] && row.value && row.value !== "") {
          grouped[row.category].push(row.value)
        }
      }
      setOptions(grouped)

      const { data: academyData, error: academyError } = await supabase
        .from("academies")
        .select("*")
        .eq("is_active", true)
      if (academyError) {
        console.error("academies 불러오기 실패:", academyError)
      } else {
        setAcademies(academyData ?? [])
      }

      setOptionsLoading(false)
    }
    load()
  }, [])

  function resetForm() {
    setPreview(null)
    setFile(null)
    setForm({
      title: "",
      year: "2024",
      type: "",
      university: "",
      academyType: "",
      academyId: "",
      tags: "",
      description: "",
    })
    setErrorMsg("")
    setSubmitting(false)
  }

  function handleClose() {
    if (submitting) return
    resetForm()
    onClose?.()
  }

  function handleImageChange(e) {
    const f = e.target.files?.[0]
    if (!f) return

    if (!ALLOWED_MIME.includes(f.type)) {
      setErrorMsg("JPG, PNG, WebP 형식의 이미지만 올릴 수 있어요.")
      return
    }
    if (f.size > MAX_SIZE_BYTES) {
      setErrorMsg("이미지 크기는 5MB 이하여야 해요.")
      return
    }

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

    if (!user) {
      setErrorMsg("로그인이 필요합니다.")
      return
    }

    const title = form.title.trim()
    if (title.length < 1 || title.length > 50) {
      setErrorMsg("제목은 1~50자로 입력해 주세요.")
      return
    }
    if (!file) {
      setErrorMsg("이미지를 선택해 주세요.")
      return
    }
    if (!form.type || !form.university || !form.academyType) {
      setErrorMsg("전형/대학교/학생 구분을 모두 선택해 주세요.")
      return
    }

    setSubmitting(true)
    setErrorMsg("")

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const safeName = `${Date.now()}.${ext}`
    const path = `${user.id}/${safeName}`

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      })

    if (uploadError) {
      console.error("Storage 업로드 실패:", uploadError)
      setErrorMsg("이미지 업로드에 실패했어요. 잠시 후 다시 시도해 주세요.")
      setSubmitting(false)
      return
    }

    const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(path)
    const publicUrl = publicData?.publicUrl

    const tagsArr = form.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    const insertPayload = {
      title,
      description: form.description.trim() || null,
      image_url: publicUrl,
      image_path: path,
      year: Number(form.year),
      art_type: form.type,
      university: form.university,
      academy_type: form.academyType,
      academy_id: form.academyId ? Number(form.academyId) : null,
      tags: tagsArr,
      user_id: user.id,
    }

    const { data: inserted, error: insertError } = await supabase
      .from("artworks")
      .insert(insertPayload)
      .select()
      .single()

    if (insertError) {
      console.error("artworks INSERT 실패:", insertError)
      // 외톨이 파일 방지: 방금 올린 이미지 삭제
      const { error: removeError } = await supabase.storage.from(BUCKET).remove([path])
      if (removeError) {
        console.warn("외톨이 파일 정리 실패:", removeError)
      }
      setErrorMsg("작품 정보 저장에 실패했어요. 다시 시도해 주세요.")
      setSubmitting(false)
      return
    }

    trackEvent("artwork_upload", {
      artwork_id: inserted?.id,
      university: form.university,
      art_type: form.type,
      academy_type: form.academyType,
      year: Number(form.year),
      tag_count: tagsArr.length,
    })

    setSubmitting(false)
    if (typeof onUploaded === "function") onUploaded(inserted)
    resetForm()
    onClose?.()
  }

  const selectClass =
    "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300 bg-white disabled:bg-gray-50 disabled:text-gray-400"
  const formDisabled = submitting

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) handleClose() }}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <DialogTitle>작품 업로드</DialogTitle>
            <p className="text-xs text-gray-500 mt-1">
              <span className="text-red-500">*</span> 표시는 필수 항목입니다
            </p>
          </DialogHeader>

          <div className="flex flex-col md:flex-row gap-6 p-6 max-h-[75vh] overflow-y-auto">
            {/* 이미지 업로드 영역 */}
            <div className="md:w-2/5">
              <label className="block text-xs font-medium text-gray-600 mb-1.5">
                작품 이미지<span className="text-red-500 ml-0.5">*</span>
              </label>
              <div
                onClick={() => !formDisabled && fileInputRef.current?.click()}
                className={`aspect-[3/4] border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 transition bg-gray-50 ${
                  formDisabled
                    ? "border-gray-200 cursor-not-allowed opacity-60"
                    : "border-gray-200 cursor-pointer hover:border-gray-400"
                }`}
              >
                {preview ? (
                  <img src={preview} alt="미리보기" className="w-full h-full object-cover rounded-xl" />
                ) : (
                  <>
                    <ImagePlus className="w-10 h-10 text-gray-300" />
                    <p className="text-sm text-gray-400">이미지를 클릭해서 업로드</p>
                    <p className="text-xs text-gray-300">JPG, PNG, WebP (최대 5MB)</p>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleImageChange}
                disabled={formDisabled}
              />
            </div>

            {/* 정보 입력 영역 */}
            <div className="md:w-3/5 space-y-4">
              <FormField label="작품 제목" required>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="예: 기초디자인 - 투명 구와 금속 원기둥"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300"
                  required
                  maxLength={50}
                  disabled={formDisabled}
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="출제 연도" required>
                  <select
                    name="year"
                    value={form.year}
                    onChange={handleChange}
                    className={selectClass}
                    disabled={formDisabled}
                  >
                    {years.filter((y) => y !== "전체").map((y) => (
                      <option key={y} value={y}>{y}년</option>
                    ))}
                  </select>
                </FormField>

                <FormField label="전형 유형" required>
                  <select
                    name="type"
                    value={form.type}
                    onChange={handleChange}
                    required
                    disabled={optionsLoading || formDisabled}
                    className={selectClass}
                  >
                    <option value="" disabled>
                      {optionsLoading ? "불러오는 중..." : "전형을 선택해 주세요"}
                    </option>
                    {options.art_type.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </FormField>
              </div>

              <FormField label="출제 대학교" required>
                <select
                  name="university"
                  value={form.university}
                  onChange={handleChange}
                  required
                  disabled={optionsLoading || formDisabled}
                  className={selectClass}
                >
                  <option value="" disabled>
                    {optionsLoading ? "불러오는 중..." : "대학교를 선택해 주세요"}
                  </option>
                  {options.university.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </FormField>

              <FormField label="학생 구분" required>
                <select
                  name="academyType"
                  value={form.academyType}
                  onChange={handleChange}
                  required
                  disabled={optionsLoading || formDisabled}
                  className={selectClass}
                >
                  <option value="" disabled>
                    {optionsLoading ? "불러오는 중..." : "학생 구분을 선택해 주세요"}
                  </option>
                  {options.academy_type.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </FormField>

              <FormField label="학원" optional>
                <select
                  name="academyId"
                  value={form.academyId}
                  onChange={handleChange}
                  disabled={optionsLoading || formDisabled}
                  className={selectClass}
                >
                  <option value="">학원 미선택</option>
                  {academies.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </FormField>

              <FormField label="태그 (쉼표로 구분)" optional>
                <input
                  name="tags"
                  value={form.tags}
                  onChange={handleChange}
                  placeholder="예: 투명체, 금속, 구"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300"
                  disabled={formDisabled}
                />
              </FormField>

              <FormField label="작품 설명" optional>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder="작품에 대한 간단한 설명을 입력해 주세요"
                  rows={3}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300 resize-none"
                  disabled={formDisabled}
                />
              </FormField>

              {errorMsg && (
                <p className="text-sm text-red-500 bg-red-50 border border-red-100 rounded-md px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          {/* 하단 버튼 */}
          <div className="flex justify-end gap-2 px-6 pb-6 pt-2 border-t">
            <Button type="button" variant="outline" onClick={handleClose} disabled={formDisabled}>
              취소
            </Button>
            <Button type="submit" className="gap-1.5" disabled={optionsLoading || formDisabled}>
              <Upload className="w-4 h-4" />
              {submitting ? "업로드 중..." : "업로드"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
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
