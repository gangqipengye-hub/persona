import { MEDIA, STILLS } from '../assets';
import type { ProjectItem } from '../themes/themeTypes';

export const PROJECTS: ProjectItem[] = [
  {
    id: 'project-tomoyo-soda',
    title: 'TOMOYO SODA',
    subtitle: 'PROMO FILM / 00:13',
    year: '2026',
    role: 'EDIT / MOTION / GRADE',
    description:
      '心之怪盗团 × CLANNAD 联名宣传片。坂上智代带着限定樱花特饮闯入 P5 菜单：三块道具面板、一条眼部切入、一次 CRITICAL HIT。全片 13 秒，每个切点都落在鼓上。',
    tags: ['PROMO FILM', 'MOTION', 'P5 UI'],
    image: STILLS.items,
    accent: '#F5C400',
    transition: 'impact',
    video: MEDIA.promoVideo,
    videoPoster: MEDIA.promoPoster,
    runtime: '00:13',
    credits: 'FEAT. TOMOYO SAKAGAMI / P5 × CLANNAD',
  },
  {
    id: 'project-phantom-menu',
    title: 'PHANTOM MENU',
    subtitle: 'INTERACTIVE THEME / THIS SITE',
    year: '2026',
    role: 'DESIGN / CODE / SOUND',
    description:
      '你正在浏览的这层界面。四套转场从真实按钮位置炸开，其中 SNS 转场用一副举着手机的 Joker 定格做骨架：通知弹出、红屏拉满、再斜切放行。菜单用漫画分镜的方式倾斜、回弹、留下残影；人物舞台把智代的立绘、眼部和汽水罐拆成可独立漂浮的图层。React + GSAP 驱动，主题、文案、音频与图像风格都能在设置里改。',
    tags: ['REACT', 'GSAP', 'WEB AUDIO'],
    image: STILLS.cutin,
    accent: '#D71920',
    transition: 'sns',
    runtime: 'LIVE',
    credits: 'BUILT FOR THIS SITE / 2026',
  },
  {
    id: 'project-night-cut-archive',
    title: 'NIGHT CUT ARCHIVE',
    subtitle: 'STILL ARCHIVE / 08 FRAMES',
    year: '2026',
    role: 'EDIT / COMPOSITE / TYPE',
    description:
      '从宣传片抽出的八张定格：开场剪影、标题卡、CRITICAL HIT、限定道具、SSR 罐身、星爆、MISSION COMPLETE 与最后的 TAKE YOUR TIME。用作整站的联系表（contact sheet），每一格都可以放大检查切边。',
    tags: ['STILLS', 'CONTACT SHEET', 'KEY ART'],
    image: STILLS.tear,
    accent: '#F1ECE2',
    transition: 'shatter',
    runtime: '08 FRAMES',
    credits: 'STILLS FROM THE SUPPLIED EDIT PACK',
  },
];
