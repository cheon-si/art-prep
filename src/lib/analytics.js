// Google Analytics 4 헬퍼
// 측정 ID는 환경변수(VITE_GA_MEASUREMENT_ID)에서 로드
// 측정 ID가 없으면 자동으로 비활성화 (개발 환경에서 안전)

const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID
const IS_ENABLED = typeof window !== "undefined" && !!GA_ID && typeof window.gtag === "function"

/**
 * GA4 이벤트 전송
 * @param {string} eventName - 이벤트명 (예: "artwork_view")
 * @param {object} params - 이벤트 파라미터 (예: { artwork_id: 1, university: "홍익대학교" })
 */
export function trackEvent(eventName, params = {}) {
  if (!IS_ENABLED) {
    // 개발 환경에서는 콘솔에 찍어서 확인
    if (import.meta.env.DEV) {
      console.log("[GA]", eventName, params)
    }
    return
  }
  window.gtag("event", eventName, params)
}

/**
 * 페이지뷰 수동 전송 (SPA 라우트 변경 시 사용)
 * @param {string} path - 페이지 경로 (예: "/artwork/123")
 * @param {string} title - 페이지 제목 (선택)
 */
export function trackPageView(path, title) {
  if (!IS_ENABLED) {
    if (import.meta.env.DEV) {
      console.log("[GA] page_view", { path, title })
    }
    return
  }
  window.gtag("event", "page_view", {
    page_path: path,
    page_title: title,
    page_location: window.location.href,
  })
}

/**
 * 로그인한 사용자 ID 세팅 (선택)
 * GA4에서 동일 사용자가 여러 기기에서 접속해도 통합 분석 가능
 * @param {string|null} userId
 */
export function setUserId(userId) {
  if (!IS_ENABLED) return
  window.gtag("config", GA_ID, { user_id: userId })
}

/**
 * 유저 속성 세팅 (선택)
 * 예: setUserProperties({ user_type: "student" })
 */
export function setUserProperties(properties) {
  if (!IS_ENABLED) return
  window.gtag("set", "user_properties", properties)
}
