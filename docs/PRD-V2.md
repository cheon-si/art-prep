# ArtPrep MVP - 미대입시 실기자료 AI 큐레이션 플랫폼

- **프로젝트 이름**: ArtPrep
- **최초 작성일**: 2026-03-18
- **최종 수정일**: 2026-05-04
- **버전**: MVP (Phase 1) — DB 충돌 수정 + 기능 범위 확정

---

## 1. 프로젝트 개요

### 한 줄 정의
미대입시 실기 참고작을 한곳에서 탐색/저장할 수 있는 핀터레스트형 갤러리 플랫폼

### 배경
미대입시생은 실기 참고작을 인스타그램, 핀터레스트, 학원 블로그 등 비정형 SNS에서 장시간 탐색하고 있으며, 참고작의 품질이나 합격 기준을 판단하기 어렵다. ArtPrep은 작품 자료를 학교/유형별로 구조화하여 신뢰성 있는 참고작 접근성을 높이고자 한다.

### 타겟 사용자 및 역할

**사용자 역할 (4종)**
- **비회원**: 갤러리 탐색만 가능, 저장/업로드 불가
- **입시생 (student)**: 미대입시 준비생. 참고작 탐색, 저장, 업로드 가능
- **강사 (teacher)**: 미술학원 강사. 작품 공유, 학생 참고작 관리
- **학원 (academy)**: 미술학원 계정. 학원 소속 학생 작품 관리, 홍보

---

## 2. MVP 기능 목록

### 2.1 갤러리 탐색 (핀터레스트형 그리드 + 필터)
> **중요도**: 높음 | **구현 상태**: UI 완료, Supabase 연동 완료

작품을 이미지 그리드(Pinterest 스타일)로 표시하고, 필터를 통해 원하는 작품을 빠르게 찾을 수 있다.

**수용 기준**
- 실기유형/학교/연도 필터가 동작하고 조합 필터링이 가능하다
- 이미지 그리드(Masonry)로 목록이 노출된다
- 비회원도 탐색이 가능하다

**관련 파일**
- `src/pages/HomePage.jsx`
- `src/components/FilterBar.jsx`
- `src/components/MasonryGrid.jsx`
- `src/components/ArtworkCard.jsx`
- `src/pages/ArtworkDetailPage.jsx`

---

### 2.2 회원가입 / 로그인
> **중요도**: 높음 | **구현 상태**: Supabase Auth 연동 완료, 2단계 폼 구현 완료

Supabase Auth 기반 이메일+비밀번호 인증을 제공한다.

**수용 기준**
- 이메일+비밀번호로 회원가입/로그인/로그아웃이 가능하다
- 회원가입은 2단계 폼(기본 정보 → 회원 유형)으로 구성된다
- profiles 테이블에 유저 타입, 상세 정보, 약관 동의가 저장된다
- 이메일 인증 없이 즉시 가입 완료 (Supabase 대시보드에서 "Confirm email" 비활성화)

**회원가입 플로우 (2단계)**

*Step 1: 기본 정보*
- 이름(필수), 이메일(필수), 비밀번호(필수, 8자 이상), 비밀번호 확인

*Step 2: 회원 유형 + 상세 정보 + 약관*
- 회원 유형: 입시생 / 강사 / 학원
- 공통: 닉네임(필수), 연락처(선택)
- 입시생 전용: 입시 연도, 수험 구분(현역/재수/N수), 지원 대학교(필수), 지원 전공, 실기 유형(복수), 소속 학원(선택)
- 강사 전용: 소속 학원, 전문 분야(복수)
- 학원 전용: 학원 이름(필수), 지도 분야(복수)
- 약관: 이용약관(필수), 개인정보(필수), 마케팅(선택)

**SSO 로그인 (카카오/네이버/Google/Apple)**: Phase 1.5에서 백엔드 연동 예정

**관련 파일**
- `src/pages/SignupPage.jsx` — 2단계 회원가입 폼
- `src/pages/LoginPage.jsx`

---

### 2.3 하트/저장 기능
> **중요도**: 높음 | **구현 상태**: Supabase 연동 완료

작품에 하트를 눌러 저장하고, 저장 보드에서 모아볼 수 있다.

**수용 기준**
- 작품 카드에서 하트 버튼으로 저장/해제가 토글된다
- 로그인한 사용자만 저장 기능을 사용할 수 있다

**상세**
- 하트 토글: INSERT / DELETE로 saved_items 테이블 연동
- 중복 저장 방지: UNIQUE(user_id, artwork_id) 제약
- like_count: artworks.like_count 컬럼으로 denormalized 관리 (하트/저장과 동일 기능)

---

### 2.4 작품 업로드
> **중요도**: 중간 | **구현 상태**: UI 완료, Supabase Storage 연동 완료

로그인한 사용자(누구나)가 작품 이미지와 메타데이터를 업로드할 수 있다.

**수용 기준**
- 이미지 파일(JPG, PNG, WebP, 최대 5MB)을 선택하고 미리보기가 가능하다
- 업로드 완료 시 갤러리에 즉시 반영된다

**상세**
- 이미지 저장: Supabase Storage `artwork-images` 버킷 (공개)
- image_url: Storage 공개 URL
- image_path: Storage 내 파일 경로 (삭제 시 활용)

**관련 파일**
- `src/components/UploadModal.jsx`

---

### 2.5 작품 수정
> **중요도**: 중간 | **구현 상태**: 구현 완료

내 업로드 페이지에서 업로드한 작품의 정보와 이미지를 수정할 수 있다.

**수용 기준**
- 작품 카드의 수정 버튼으로 수정 모달이 열린다
- 제목, 연도, 전형, 대학교, 학생 구분, 태그, 설명, 이미지를 수정할 수 있다
- 이미지를 교체하거나 유지할 수 있다

**관련 파일**
- `src/components/EditModal.jsx`
- `src/pages/MyUploadsPage.jsx`

---

### 2.6 AI 큐레이션 (선택 — 시간 허락 시)
> **중요도**: 중간 | **구현 상태**: 미구현

회원이 프로필(목표 학교, 실기유형)을 입력하면 AI가 추천 작품과 이유를 제공한다.

---

## 3. 데이터 구조 (Supabase 테이블)

### 3.1 artworks (작품)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGINT | PK, 자동증가 |
| title | TEXT | 작품 제목 (NOT NULL) |
| description | TEXT | 작품 설명 |
| image_url | TEXT | 이미지 공개 URL (Storage publicUrl) |
| image_path | TEXT | Storage 내 파일 경로 (삭제 시 활용) |
| year | INTEGER | 출제 연도 (NOT NULL) |
| art_type | TEXT | 실기유형 (NOT NULL) |
| university | TEXT | 대학교명 (NOT NULL, DEFAULT '미지정') |
| academy_type | TEXT | 현역 / 재수생 / N수생 |
| tags | TEXT[] | 태그 배열 (DEFAULT '{}') |
| like_count | INTEGER | 하트/저장 수 (DEFAULT 0, denormalized) |
| user_id | UUID | FK → auth.users (업로더, NULL = 관리자 등록) |
| created_at | TIMESTAMPTZ | 등록일 |
| updated_at | TIMESTAMPTZ | 수정일 |

**권한 (RLS)**
- SELECT: 누구나 (anon + authenticated)
- INSERT: 로그인한 사용자만 (authenticated)

### 3.2 profiles (회원 프로필)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | UUID | PK, FK → auth.users |
| user_type | TEXT | 'student' / 'teacher' / 'academy' |
| name | TEXT | 실명 |
| nickname | TEXT | 닉네임 |
| phone | TEXT | 연락처 |
| target_university | TEXT | 지원 대학교 (입시생) |
| target_major | TEXT | 지원 전공 (입시생) |
| target_year | INTEGER | 입시 연도 (입시생) |
| current_status | TEXT | 현역 / 재수 / N수 (입시생) |
| academy_name | TEXT | 소속/운영 학원명 |
| exam_types | TEXT[] | 실기유형 배열 |
| agree_terms | BOOLEAN | 이용약관 동의 |
| agree_privacy | BOOLEAN | 개인정보 동의 |
| agree_marketing | BOOLEAN | 마케팅 동의 |
| created_at | TIMESTAMPTZ | 가입일 |
| updated_at | TIMESTAMPTZ | 수정일 |

**권한 (RLS)**: 본인만 조회/생성/수정 (id = auth.uid())

### 3.3 saved_items (하트/저장)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGINT | PK, 자동증가 |
| user_id | UUID | FK → auth.users |
| artwork_id | BIGINT | FK → artworks |
| created_at | TIMESTAMPTZ | 저장일 |

**제약**: UNIQUE(user_id, artwork_id)
**권한 (RLS)**: 본인의 저장만 조회/생성/삭제

### 3.4 filter_options (필터 마스터)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL | PK |
| category | TEXT | 'university' / 'art_type' / 'academy_type' |
| value | TEXT | 옵션 값 |
| display_order | INTEGER | 정렬 순서 |
| is_active | BOOLEAN | 활성 여부 |

**권한 (RLS)**: 누구나 SELECT 가능

### 3.5 Supabase Storage

- **버킷명**: `artwork-images` (공개)
- artworks 테이블의 image_url 컬럼에 공개 URL, image_path에 파일 경로 저장

---

## 4. 기술 스택

- **프론트엔드**: React 19 + Vite + Tailwind CSS 3
- **UI 컴포넌트**: Radix UI + Lucide Icons
- **라우팅**: React Router DOM 7
- **백엔드/DB**: Supabase (Auth, Database, Storage)
- **배포**: Vercel

---

## 5. 로드맵

### Phase 1 (MVP) — 완료
- 갤러리 탐색 + 필터 ✅
- 회원가입 2단계 폼 + Supabase Auth 연동 ✅
- 하트/저장 기능 ✅
- 작품 업로드 (Storage 연동) ✅
- 작품 수정 ✅
- 로그인 페이지 ✅

### Phase 1.5
- SSO 로그인 백엔드 연동 (카카오, 네이버, Google, Apple)
- 저장 보드 페이지 고도화
- 프로필 수정 페이지

### Phase 2
- AI 큐레이션 (Gemini API)

### 향후 (MVP 이후)
- 관리자 페이지 (현재는 Supabase 대시보드에서 직접 관리)
- GA 이벤트 트래킹 (작품 조회, 저장, 업로드, 검색어, 필터 사용)
- 모바일 최적화
