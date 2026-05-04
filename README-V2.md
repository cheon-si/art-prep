# ArtPrep - 미대입시 작품 갤러리

미대입시 합격작과 작품들을 탐색하고 공유할 수 있는 웹 갤러리 서비스입니다.

## 주요 기능

- **작품 갤러리** - 핀터레스트 스타일 Masonry 그리드로 작품 탐색
- **필터 & 검색** - 대학교, 전형 유형, 학생 구분, 출제 연도별 필터링
- **작품 상세보기** - 별도 페이지로 작품 정보, 태그, 좋아요 확인
- **회원가입 / 로그인** - Supabase Auth 기반 이메일+비밀번호 (2단계 폼)
- **작품 업로드 / 수정** - Supabase Storage 기반 이미지 업로드 및 수정
- **하트/저장** - 마음에 드는 작품을 저장하고 모아보기

## 기술 스택

- **Frontend**: React 19 + Vite
- **스타일링**: Tailwind CSS
- **라우팅**: React Router v7
- **UI 컴포넌트**: Radix UI (Dialog, Tabs, Toast 등)
- **아이콘**: Lucide React
- **백엔드 / DB**: Supabase (PostgreSQL, Auth, Storage)

## 시작하기

```bash
npm install

# .env 파일 생성
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

npm run dev
```

## 프로젝트 구조

```
src/
├── components/           # UI 컴포넌트
│   ├── ui/               # 공통 UI (Button, Badge, Dialog)
│   ├── Header.jsx
│   ├── FilterBar.jsx
│   ├── MasonryGrid.jsx
│   ├── ArtworkCard.jsx
│   ├── UploadModal.jsx   # 작품 업로드
│   └── EditModal.jsx     # 작품 수정
├── contexts/
│   └── AuthContext.jsx
├── data/
│   └── artworks.js       # years 상수 (필터 옵션은 filter_options 테이블)
├── lib/
│   ├── supabase.js
│   └── utils.js
└── pages/
    ├── HomePage.jsx
    ├── LoginPage.jsx
    ├── SignupPage.jsx     # 2단계 회원가입 폼
    ├── ArtworkDetailPage.jsx
    ├── MyUploadsPage.jsx
    └── SavedPage.jsx
```

## Supabase 테이블

### artworks
작품 데이터 메인 테이블

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | bigint | PK, 자동 증가 |
| title | text | 작품 제목 |
| description | text | 작품 설명 |
| image_url | text | 이미지 공개 URL |
| image_path | text | Storage 파일 경로 |
| year | integer | 출제 연도 |
| art_type | text | 전형 유형 |
| university | text | 대학교명 |
| academy_type | text | 학생 구분 |
| tags | text[] | 태그 배열 |
| like_count | integer | 하트/저장 수 |
| user_id | uuid | 업로더 (auth.users FK) |
| created_at | timestamptz | 등록일 |
| updated_at | timestamptz | 수정일 |

### profiles
사용자 프로필 (auth.users 연동)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | uuid | PK, auth.users FK |
| user_type | text | 'student' / 'teacher' / 'academy' |
| name | text | 실명 |
| nickname | text | 닉네임 |
| phone | text | 연락처 |
| target_university | text | 지원 대학교 (입시생) |
| target_major | text | 지원 전공 (입시생) |
| target_year | integer | 입시 연도 (입시생) |
| current_status | text | 현역/재수/N수 (입시생) |
| academy_name | text | 소속/운영 학원명 |
| exam_types | text[] | 실기유형 배열 |
| agree_terms | boolean | 이용약관 동의 |
| agree_privacy | boolean | 개인정보 동의 |
| agree_marketing | boolean | 마케팅 동의 |
| created_at | timestamptz | 가입일 |
| updated_at | timestamptz | 수정일 |

### saved_items
하트/저장 내역

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | bigint | PK, 자동 증가 |
| user_id | uuid | 저장한 사용자 (auth.users FK) |
| artwork_id | bigint | 저장된 작품 (artworks FK) |
| created_at | timestamptz | 저장일 |

### filter_options
필터 옵션 마스터 테이블

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | bigserial | PK |
| category | text | 'university' / 'art_type' / 'academy_type' |
| value | text | 옵션 값 |
| display_order | integer | 정렬 순서 |
| is_active | boolean | 활성 여부 |

## Supabase Storage

- **버킷명**: `artwork-images` (공개)
- artworks.image_url: 공개 URL
- artworks.image_path: 파일 경로 (삭제 시 활용)
