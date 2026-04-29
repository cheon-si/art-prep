-- 04. filter_options 마스터 테이블 생성 + artworks 기존 값 시딩
-- 목적: 필터 옵션(대학교/전형 유형/학생 구분)을 하드코딩 배열에서 분리,
--       표기 흔들림 방지 · 순서 제어 · 활성/비활성 관리
-- 실행 방법: Supabase Studio SQL Editor에 전체 블록 붙여넣고 Run
--           (또는 mcp__supabase__apply_migration)

-- ======================================================
-- 1) filter_options 테이블
-- ======================================================
CREATE TABLE IF NOT EXISTS public.filter_options (
  id             BIGSERIAL PRIMARY KEY,
  category       TEXT NOT NULL CHECK (category IN ('university', 'art_type', 'academy_type')),
  value          TEXT NOT NULL,
  display_order  INTEGER NOT NULL DEFAULT 0,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (category, value)
);

-- 조회용 인덱스: 활성 옵션을 카테고리별 정렬 순으로 자주 조회
CREATE INDEX IF NOT EXISTS idx_filter_options_category_order
  ON public.filter_options (category, display_order)
  WHERE is_active = true;

-- RLS: 누구나 SELECT 가능 (마스터 데이터라 공개)
ALTER TABLE public.filter_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "filter_options_select_all" ON public.filter_options;
CREATE POLICY "filter_options_select_all" ON public.filter_options
  FOR SELECT USING (true);


-- ======================================================
-- 2) artworks 의 distinct 값을 category별로 시딩
--    - null / 빈 문자열 제외
--    - display_order: 값 가나다순으로 10 단위 부여 (중간 삽입 여유)
--    - 이미 존재하는 (category, value)는 무시
-- ======================================================
INSERT INTO public.filter_options (category, value, display_order)
SELECT
  category,
  value,
  (ROW_NUMBER() OVER (
    PARTITION BY category
    ORDER BY
      CASE WHEN value = '미지정' THEN 1 ELSE 0 END,  -- '미지정'은 항상 맨 뒤
      value
  )) * 10 AS display_order
FROM (
  SELECT DISTINCT 'university'::text   AS category, university   AS value
  FROM public.artworks
  WHERE university IS NOT NULL AND university <> ''

  UNION ALL

  SELECT DISTINCT 'art_type'::text     AS category, art_type     AS value
  FROM public.artworks
  WHERE art_type IS NOT NULL AND art_type <> ''

  UNION ALL

  SELECT DISTINCT 'academy_type'::text AS category, academy_type AS value
  FROM public.artworks
  WHERE academy_type IS NOT NULL AND academy_type <> ''
) AS src
ON CONFLICT (category, value) DO NOTHING;
