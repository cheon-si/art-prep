import { useState, useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowLeft, Eye, EyeOff, Check } from "lucide-react"
import { Button } from "../components/ui/button"
import { supabase } from "../lib/supabase"
import { trackEvent } from "../lib/analytics"

const INIT_STEP1 = { name: "", email: "", password: "", passwordConfirm: "" }
const INIT_STEP2 = {
  userType: "student",
  nickname: "",
  phone: "",
  targetYear: "",
  currentStatus: "",
  targetUniversity: "",
  targetMajor: "",
  examTypes: [],
  academyName: "",
  agreeTerms: false,
  agreePrivacy: false,
  agreeMarketing: false,
}
const USER_TYPES = [
  { value: "student", label: "입시생", desc: "미대입시 준비 중인 학생" },
  { value: "teacher", label: "강사", desc: "미술학원 강사" },
  { value: "academy", label: "학원", desc: "미술학원 계정" },
]
const STATUS_OPTIONS = ["현역", "재수", "N수"]

export default function SignupPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [step1, setStep1] = useState(INIT_STEP1)
  const [step2, setStep2] = useState(INIT_STEP2)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [artTypes, setArtTypes] = useState([])

  useEffect(() => {
    trackEvent("signup_start")
    supabase
      .from("filter_options")
      .select("value")
      .eq("category", "art_type")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .then(({ data }) => setArtTypes((data ?? []).map((r) => r.value)))
  }, [])

  function handleStep1Change(e) {
    setStep1((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setError("")
  }

  function handleStep2Change(e) {
    const { name, value, type, checked } = e.target
    setStep2((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }))
  }

  function toggleExamType(type) {
    setStep2((prev) => ({
      ...prev,
      examTypes: prev.examTypes.includes(type)
        ? prev.examTypes.filter((t) => t !== type)
        : [...prev.examTypes, type],
    }))
  }

  function validateStep1() {
    if (!step1.name.trim()) return "이름을 입력해 주세요."
    if (!step1.email.trim()) return "이메일을 입력해 주세요."
    if (step1.password.length < 8) return "비밀번호는 8자 이상으로 입력해 주세요."
    if (step1.password !== step1.passwordConfirm) return "비밀번호가 일치하지 않습니다."
    return null
  }

  function validateStep2() {
    if (!step2.nickname.trim()) return "닉네임을 입력해 주세요."
    if (step2.userType === "student" && !step2.targetUniversity.trim()) return "지원 대학교를 입력해 주세요."
    if (step2.userType === "academy" && !step2.academyName.trim()) return "학원 이름을 입력해 주세요."
    if (!step2.agreeTerms || !step2.agreePrivacy) return "필수 약관에 동의해 주세요."
    return null
  }

  function handleNextStep(e) {
    e.preventDefault()
    const err = validateStep1()
    if (err) { setError(err); return }
    setError("")
    trackEvent("signup_step1_complete")
    setStep(2)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const err = validateStep2()
    if (err) { setError(err); return }
    setLoading(true)
    setError("")

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: step1.email,
      password: step1.password,
      options: { data: { name: step1.name, nickname: step2.nickname } },
    })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    const userId = authData.user?.id
    if (userId) {
      await supabase.from("profiles").upsert(buildProfilePayload(userId, step1, step2))
    }

    trackEvent("signup_complete", {
      user_type: step2.userType,
      has_academy: !!step2.academyName,
    })
    navigate("/")
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <SignupHeader />
      <div className="flex items-start justify-center px-4 py-8 md:py-16">
        <div className="w-full max-w-md">
          <StepIndicator step={step} />
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
            {error && <ErrorBanner msg={error} />}
            {step === 1 ? (
              <Step1Form
                form={step1}
                showPassword={showPassword}
                onTogglePassword={() => setShowPassword(!showPassword)}
                onChange={handleStep1Change}
                onNext={handleNextStep}
              />
            ) : (
              <Step2Form
                form={step2}
                artTypes={artTypes}
                onChange={handleStep2Change}
                onToggleExamType={toggleExamType}
                onBack={() => { setError(""); setStep(1) }}
                onSubmit={handleSubmit}
                loading={loading}
              />
            )}
          </div>
          <LoginLink />
        </div>
      </div>
    </div>
  )
}

function buildProfilePayload(userId, step1, step2) {
  return {
    id: userId,
    user_type: step2.userType,
    name: step1.name,
    nickname: step2.nickname,
    phone: step2.phone || null,
    target_university: step2.targetUniversity || null,
    target_major: step2.targetMajor || null,
    target_year: step2.targetYear ? Number(step2.targetYear) : null,
    current_status: step2.currentStatus || null,
    academy_name: step2.academyName || null,
    exam_types: step2.examTypes,
    agree_terms: step2.agreeTerms,
    agree_privacy: step2.agreePrivacy,
    agree_marketing: step2.agreeMarketing,
  }
}

function SignupHeader() {
  return (
    <header className="w-full bg-white border-b border-gray-100">
      <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-1.5 text-gray-500 hover:text-gray-900 transition text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">돌아가기</span>
        </Link>
        <Link to="/" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-gray-900 rounded-md flex items-center justify-center">
            <span className="text-white text-xs font-bold">A</span>
          </div>
          <span className="font-bold text-gray-900">ArtPrep</span>
        </Link>
        <div className="w-16" />
      </div>
    </header>
  )
}

function StepIndicator({ step }) {
  return (
    <div className="text-center mb-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">회원가입</h1>
      <div className="flex items-center justify-center gap-2 text-sm">
        <span className={step === 1 ? "text-gray-900 font-medium" : "text-gray-400"}>1. 기본 정보</span>
        <span className="text-gray-300">›</span>
        <span className={step === 2 ? "text-gray-900 font-medium" : "text-gray-400"}>2. 회원 유형</span>
      </div>
    </div>
  )
}

function ErrorBanner({ msg }) {
  return <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">{msg}</div>
}

function LoginLink() {
  return (
    <p className="text-center text-sm text-gray-500 mt-6">
      이미 계정이 있으신가요?{" "}
      <Link to="/login" className="text-gray-900 font-medium hover:underline">로그인</Link>
    </p>
  )
}

function Step1Form({ form, showPassword, onTogglePassword, onChange, onNext }) {
  return (
    <form onSubmit={onNext} className="space-y-4">
      <Field label="이름" required>
        <input name="name" value={form.name} onChange={onChange}
          placeholder="실명을 입력해 주세요" className="form-input" required />
      </Field>
      <Field label="이메일" required>
        <input name="email" type="email" value={form.email} onChange={onChange}
          placeholder="example@email.com" className="form-input" required />
      </Field>
      <Field label="비밀번호" required hint="8자 이상">
        <div className="relative">
          <input name="password" type={showPassword ? "text" : "password"}
            value={form.password} onChange={onChange}
            placeholder="비밀번호를 입력해 주세요" className="form-input pr-10" required />
          <PasswordToggle show={showPassword} onToggle={onTogglePassword} />
        </div>
      </Field>
      <Field label="비밀번호 확인" required>
        <input name="passwordConfirm" type="password" value={form.passwordConfirm} onChange={onChange}
          placeholder="비밀번호를 다시 입력해 주세요" className="form-input" required />
      </Field>
      <Button type="submit" className="w-full h-11 text-sm font-medium mt-2">다음</Button>
    </form>
  )
}

function Step2Form({ form, artTypes, onChange, onToggleExamType, onBack, onSubmit, loading }) {
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <UserTypeSelector
        value={form.userType}
        onChange={(v) => onChange({ target: { name: "userType", value: v } })}
      />
      <Field label="닉네임" required>
        <input name="nickname" value={form.nickname} onChange={onChange}
          placeholder="갤러리에서 사용할 닉네임" className="form-input" />
      </Field>
      <Field label="연락처" optional>
        <input name="phone" value={form.phone} onChange={onChange}
          placeholder="010-0000-0000" className="form-input" />
      </Field>
      {form.userType === "student" && (
        <StudentFields form={form} artTypes={artTypes} onChange={onChange} onToggleExamType={onToggleExamType} />
      )}
      {form.userType === "teacher" && (
        <TeacherFields form={form} artTypes={artTypes} onChange={onChange} onToggleExamType={onToggleExamType} />
      )}
      {form.userType === "academy" && (
        <AcademyFields form={form} artTypes={artTypes} onChange={onChange} onToggleExamType={onToggleExamType} />
      )}
      <AgreementSection form={form} onChange={onChange} />
      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1">이전</Button>
        <Button type="submit" className="flex-1 h-11 text-sm font-medium" disabled={loading}>
          {loading ? "가입 중..." : "가입하기"}
        </Button>
      </div>
    </form>
  )
}

function UserTypeSelector({ value, onChange }) {
  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-2">
        회원 유형 <span className="text-red-500">*</span>
      </p>
      <div className="grid grid-cols-3 gap-2">
        {USER_TYPES.map((t) => (
          <button
            key={t.value} type="button" onClick={() => onChange(t.value)}
            className={`p-3 rounded-xl border-2 text-left transition ${
              value === t.value ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <p className="text-sm font-medium text-gray-900">{t.label}</p>
            <p className="text-xs text-gray-400 mt-0.5">{t.desc}</p>
          </button>
        ))}
      </div>
    </div>
  )
}

function StudentFields({ form, artTypes, onChange, onToggleExamType }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label="입시 연도">
          <input name="targetYear" type="number" value={form.targetYear} onChange={onChange}
            placeholder="2025" min="2020" max="2030" className="form-input" />
        </Field>
        <Field label="수험 구분">
          <select name="currentStatus" value={form.currentStatus} onChange={onChange} className="form-input">
            <option value="">선택</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <Field label="지원 대학교" required>
        <input name="targetUniversity" value={form.targetUniversity} onChange={onChange}
          placeholder="예: 홍익대학교" className="form-input" />
      </Field>
      <Field label="지원 전공">
        <input name="targetMajor" value={form.targetMajor} onChange={onChange}
          placeholder="예: 회화과" className="form-input" />
      </Field>
      <ExamTypeChips selected={form.examTypes} artTypes={artTypes} onToggle={onToggleExamType} />
      <Field label="소속 학원" optional>
        <input name="academyName" value={form.academyName} onChange={onChange}
          placeholder="소속 학원명 (선택)" className="form-input" />
      </Field>
    </>
  )
}

function TeacherFields({ form, artTypes, onChange, onToggleExamType }) {
  return (
    <>
      <Field label="소속 학원">
        <input name="academyName" value={form.academyName} onChange={onChange}
          placeholder="소속 학원명" className="form-input" />
      </Field>
      <ExamTypeChips selected={form.examTypes} artTypes={artTypes} onToggle={onToggleExamType} label="전문 분야" />
    </>
  )
}

function AcademyFields({ form, artTypes, onChange, onToggleExamType }) {
  return (
    <>
      <Field label="학원 이름" required>
        <input name="academyName" value={form.academyName} onChange={onChange}
          placeholder="학원 이름을 입력해 주세요" className="form-input" />
      </Field>
      <ExamTypeChips selected={form.examTypes} artTypes={artTypes} onToggle={onToggleExamType} label="지도 분야" />
    </>
  )
}

function ExamTypeChips({ selected, artTypes, onToggle, label = "실기 유형" }) {
  if (!artTypes.length) return null
  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {artTypes.map((type) => (
          <button
            key={type} type="button" onClick={() => onToggle(type)}
            className={`px-3 py-1.5 rounded-full border text-xs font-medium transition ${
              selected.includes(type)
                ? "border-gray-900 bg-gray-900 text-white"
                : "border-gray-200 text-gray-600 hover:border-gray-400"
            }`}
          >
            {type}
          </button>
        ))}
      </div>
    </div>
  )
}

function AgreementSection({ form, onChange }) {
  return (
    <div className="space-y-2 pt-2 border-t border-gray-100">
      <p className="text-sm font-medium text-gray-700 mb-3">약관 동의</p>
      <CheckItem name="agreeTerms" checked={form.agreeTerms} onChange={onChange} label="[필수] 이용약관 동의" />
      <CheckItem name="agreePrivacy" checked={form.agreePrivacy} onChange={onChange} label="[필수] 개인정보 수집·이용 동의" />
      <CheckItem name="agreeMarketing" checked={form.agreeMarketing} onChange={onChange} label="[선택] 마케팅 정보 수신 동의" />
    </div>
  )
}

function CheckItem({ name, checked, onChange, label }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <div className={`w-4 h-4 rounded border flex items-center justify-center transition ${
        checked ? "bg-gray-900 border-gray-900" : "border-gray-300"
      }`}>
        {checked && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
      </div>
      <input type="checkbox" name={name} checked={checked} onChange={onChange} className="hidden" />
      <span className="text-sm text-gray-600">{label}</span>
    </label>
  )
}

function PasswordToggle({ show, onToggle }) {
  return (
    <button type="button" onClick={onToggle}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
      {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  )
}

function Field({ label, required, optional, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
        {optional && <span className="text-xs text-gray-400 ml-1 font-normal">(선택)</span>}
        {hint && <span className="text-xs text-gray-400 ml-1.5 font-normal">{hint}</span>}
      </label>
      {children}
    </div>
  )
}
