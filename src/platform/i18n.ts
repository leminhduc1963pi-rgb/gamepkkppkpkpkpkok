export type WebLang = 'vi' | 'en' | 'ja' | 'ko';

export const WEB_LANG_LABELS: Record<WebLang, string> = {
  vi: 'Tiếng Việt',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
};

export interface WebLocaleText {
  portalTitle: string;
  portalSubtitle: string;
  enterBattle: string;
  continueSave: string;
  quickTour: string;
  skipNextTime: string;
  gameHubBtn: string;
  systemBtn: string;
  photoBtn: string;
  fullscreenEnter: string;
  fullscreenExit: string;
  offlineBanner: string;
  installApp: string;
  iosInstall: string;
  tabOverview: string;
  tabAchievements: string;
  tabLeaderboard: string;
  tabGallery: string;
  tabCustomize: string;
  tabControls: string;
  tabNews: string;
  tabDiagnostics: string;
  tabLegal: string;
  tabOnlinePortal: string;
  tabOnlineRank: string;
  tabCommunity: string;
  tabRewards: string;
  tabSupportAdmin: string;
  registerAccount: string;
  loginAccount: string;
  commandSearch: string;
  newsBadgeNew: string;
  maintenanceNotice: string;
  securityTitle: string;
  roadmapTitle: string;
  lfgTitle: string;
  pollsTitle: string;
  missionsTitle: string;
}

export const WEB_LOCALE: Record<WebLang, WebLocaleText> = {
  vi: {
    portalTitle: 'OMEGA REALM 3D',
    portalSubtitle: 'Đại Chiến Thế Giới Mở 7km · 5.000 Tướng · 1.000 Boss Titan · 220+ Tuyệt Chiêu',
    enterBattle: 'Vào Chiến Trường Ngay',
    continueSave: 'Tiếp Tục Tiến Trình',
    quickTour: 'Hướng Dẫn Tân Thủ',
    skipNextTime: 'Tự động vào thẳng game ở lần mở sau',
    gameHubBtn: 'Cổng Game',
    systemBtn: 'Hệ Thống [F1]',
    photoBtn: 'Chụp Ảnh [F9]',
    fullscreenEnter: 'Toàn Màn Hình [F11]',
    fullscreenExit: 'Thoát Toàn Màn Hình',
    offlineBanner: 'Đang Ngoại Tuyến — Tiến trình lưu cục bộ vẫn hoạt động bình thường',
    installApp: 'Cài Ứng Dụng',
    iosInstall: 'Cài trên iOS',
    tabOverview: 'Hồ Sơ & Lưu Trữ',
    tabAchievements: 'Thành Tựu',
    tabLeaderboard: 'Bảng Danh Vọng',
    tabGallery: 'Ảnh Chụp',
    tabCustomize: 'Tùy Chỉnh HUD',
    tabControls: 'Phím Tắt & Tay Cầm',
    tabNews: 'Tin Cập Nhật',
    tabDiagnostics: 'Chẩn Đoán & Báo Lỗi',
    tabLegal: 'Giới Thiệu & Pháp Lý',
    tabOnlinePortal: 'Cổng Online & Server',
    tabOnlineRank: 'BXH Toàn Cầu & Danh Bạ',
    tabCommunity: 'Bang Hội, Chat & Wiki',
    tabRewards: 'Quà, Mail & Điểm Danh',
    tabSupportAdmin: 'Hỗ Trợ, FAQ & Admin',
    registerAccount: 'Đăng Ký Tài Khoản',
    loginAccount: 'Đăng Nhập',
    commandSearch: 'Tìm Nhanh [Ctrl+K]',
    newsBadgeNew: 'MỚI',
    maintenanceNotice: 'Thông Báo Vận Hành Server',
    securityTitle: 'Bảo Mật Tài Khoản & Nhật Ký Thiết Bị',
    roadmapTitle: 'Lộ Trình Phát Triển Công Khai',
    lfgTitle: 'Bảng Chiêu Mộ Tổ Đội Săn Boss (LFG)',
    pollsTitle: 'Bình Chọn Cộng Đồng Trực Tiếp',
    missionsTitle: 'Nhiệm Vụ Web Hàng Ngày',
  },
  en: {
    portalTitle: 'OMEGA REALM 3D',
    portalSubtitle: '7km Open-World 3D Action RPG · 5,000 Heroes · 1,000 Titan Bosses · 220+ Skills',
    enterBattle: 'Enter Battlefield Now',
    continueSave: 'Continue Saved Journey',
    quickTour: 'Beginner Guide',
    skipNextTime: 'Skip title screen on next visit',
    gameHubBtn: 'Game Hub',
    systemBtn: 'System [F1]',
    photoBtn: 'Photo [F9]',
    fullscreenEnter: 'Fullscreen [F11]',
    fullscreenExit: 'Exit Fullscreen',
    offlineBanner: 'Offline Mode — Local saves & gameplay continue seamlessly',
    installApp: 'Install App',
    iosInstall: 'Install on iOS',
    tabOverview: 'Profile & Save',
    tabAchievements: 'Achievements',
    tabLeaderboard: 'Hall of Fame',
    tabGallery: 'Screenshots',
    tabCustomize: 'HUD Customizer',
    tabControls: 'Controls & Gamepad',
    tabNews: 'Patch Notes',
    tabDiagnostics: 'Diagnostics & Report',
    tabLegal: 'About & Legal',
    tabOnlinePortal: 'Online Portal & Shards',
    tabOnlineRank: 'Global Rank & Players',
    tabCommunity: 'Clans, Chat & Wiki',
    tabRewards: 'Rewards, Mail & Check-in',
    tabSupportAdmin: 'Support, FAQ & Admin',
    registerAccount: 'Register Account',
    loginAccount: 'Sign In',
    commandSearch: 'Quick Search [Ctrl+K]',
    newsBadgeNew: 'NEW',
    maintenanceNotice: 'Live Server Operations Notice',
    securityTitle: 'Account Security & Audit Timeline',
    roadmapTitle: 'Public Development Roadmap',
    lfgTitle: 'Cross-Shard LFG Party Board',
    pollsTitle: 'Live Community Polls',
    missionsTitle: 'Daily Web Missions',
  },
  ja: {
    portalTitle: 'OMEGA REALM 3D',
    portalSubtitle: '7kmオープンワールド3D RPG · 5,000英雄 · 1,000タイタンボス · 220+スキル',
    enterBattle: '今すぐ戦場へ',
    continueSave: 'セーブから再開',
    quickTour: '初心者ガイド',
    skipNextTime: '次回からタイトル画面をスキップ',
    gameHubBtn: 'ゲームハブ',
    systemBtn: 'システム [F1]',
    photoBtn: '撮影 [F9]',
    fullscreenEnter: '全画面 [F11]',
    fullscreenExit: '全画面を終了',
    offlineBanner: 'オフライン — ローカルセーブは正常に保護されています',
    installApp: 'アプリ導入',
    iosInstall: 'iOSに導入',
    tabOverview: 'プロフィールとセーブ',
    tabAchievements: '実績',
    tabLeaderboard: '殿堂ランキング',
    tabGallery: 'スクリーンショット',
    tabCustomize: 'HUD設定',
    tabControls: '操作とゲームパッド',
    tabNews: 'アップデート情報',
    tabDiagnostics: '診断とレポート',
    tabLegal: '概要と規約',
    tabOnlinePortal: 'オンラインとサーバー',
    tabOnlineRank: '世界ランキング',
    tabCommunity: 'クラン・チャット・攻略',
    tabRewards: '報酬・メール・出席',
    tabSupportAdmin: 'サポートと管理',
    registerAccount: '新規登録',
    loginAccount: 'ログイン',
    commandSearch: 'クイック検索 [Ctrl+K]',
    newsBadgeNew: '新着',
    maintenanceNotice: 'サーバー運用のお知らせ',
    securityTitle: 'アカウント保護と操作履歴',
    roadmapTitle: '公開開発ロードマップ',
    lfgTitle: 'ボス討伐パーティ募集 (LFG)',
    pollsTitle: 'コミュニティ投票',
    missionsTitle: 'デイリーWebミッション',
  },
  ko: {
    portalTitle: 'OMEGA REALM 3D',
    portalSubtitle: '7km 오픈월드 3D 액션 RPG · 영웅 5,000명 · 타이탄 보스 1,000종 · 스킬 220+',
    enterBattle: '전장 입장하기',
    continueSave: '이어서 플레이',
    quickTour: '초보자 가이드',
    skipNextTime: '다음 방문 시 타이틀 화면 건너뛰기',
    gameHubBtn: '게임 허브',
    systemBtn: '시스템 [F1]',
    photoBtn: '포토 [F9]',
    fullscreenEnter: '전체 화면 [F11]',
    fullscreenExit: '전체 화면 종료',
    offlineBanner: '오프라인 모드 — 로컬 저장 데이터가 안전하게 유지됩니다',
    installApp: '앱 설치',
    iosInstall: 'iOS 설치',
    tabOverview: '프로필 및 저장',
    tabAchievements: '업적',
    tabLeaderboard: '명예의 전당',
    tabGallery: '스크린샷',
    tabCustomize: 'HUD 사용자 지정',
    tabControls: '조작 및 게임패드',
    tabNews: '패치 노트',
    tabDiagnostics: '시스템 진단',
    tabLegal: '정보 및 약관',
    tabOnlinePortal: '온라인 서버 포털',
    tabOnlineRank: '글로벌 랭킹',
    tabCommunity: '클랜·채팅·공략',
    tabRewards: '보상·우편·출석',
    tabSupportAdmin: '고객지원 및 관리자',
    registerAccount: '계정 등록',
    loginAccount: '로그인',
    commandSearch: '빠른 검색 [Ctrl+K]',
    newsBadgeNew: '신규',
    maintenanceNotice: '서버 운영 공지',
    securityTitle: '계정 보안 및 활동 기록',
    roadmapTitle: '공개 개발 로드맵',
    lfgTitle: '보스 토벌 파티 모집 (LFG)',
    pollsTitle: '실시간 커뮤니티 투표',
    missionsTitle: '일일 웹 미션',
  },
};

export function cycleWebLang(cur: WebLang): WebLang {
  const order: WebLang[] = ['vi', 'en', 'ja', 'ko'];
  const idx = order.indexOf(cur);
  return order[(idx + 1) % order.length];
}
