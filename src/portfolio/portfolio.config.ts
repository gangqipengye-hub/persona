export interface PortfolioLink {
  label: string;
  href: string;
}

export interface PortfolioCaseStudy {
  problem?: string;
  implementation?: readonly string[];
  verification?: string;
  evidence?: readonly PortfolioLink[];
}

export interface PortfolioProject {
  title: string;
  kind: string;
  summary: string;
  mark?: string;
  slug?: string;
  featureLabel?: string;
  teaser?: string;
  highlights?: readonly string[];
  accent?: string;
  tags?: readonly string[];
  image?: { src: string; alt: string };
  coverNote?: string;
  brief?: string;
  caseStudy?: PortfolioCaseStudy;
  exhibit?: { src: string; alt: string; caption: string };
  links?: readonly PortfolioLink[];
}

export interface PortfolioConfig {
  name: string;
  brand: string;
  headline: string;
  introduction: string;
  accent?: string;
  portrait?: { src: string; width?: number; height?: number; hasAlpha?: boolean };
  biography?: readonly string[];
  projects?: readonly PortfolioProject[];
  featuredProjects?: readonly string[];
  contact?: readonly PortfolioLink[];
}

// 只改这里。public/ 里的图片可写成 assets/filename.webp；不填的栏目不会显示。
export const portfolio: PortfolioConfig = {
  name: '你的名字',
  brand: 'PORTFOLIO',
  headline: '我的项目与作品',
  introduction: '我做影音软件、数学可视化和叙事游戏。',
  accent: '#f5253d',
  biography: [
    '这里可以写你是谁、擅长什么，以及近期最想解决的问题。',
    '可以补上自己的职责、成果、学习方向，或你想找的合作机会。',
  ],
  featuredProjects: ['kotomino', 'metube', 'sword-and-magic'],
  projects: [
    {
      title: 'MeTube', kind: '本地流媒体平台', slug: 'metube', accent: '#9ce9cd',
      image: { src: 'assets/portfolio/metube.svg', alt: '媒体库、播放器与影片条带的插画' },
      coverNote: '媒体库 · 界面示意',
      teaser: '在一个本地媒体库里找片、收藏和播放。',
      caseStudy: {
        problem: '影音文件散在多个文件夹里。找片、接着看和回到想收藏的片段，往往要重新定位。',
        implementation: [
          '公开版把本地视频和音乐放进同一个应用。视频库支持分类、搜索和播放列表。',
          '播放器保存播放进度，也能为片段添加时间戳笔记和收藏。',
        ],
        verification: '公开源码可以核对各功能的入口。公开验收记录列出了 UI 测试、Java 单元测试及浏览器检查的条件与结果。',
      },
      summary: '在本地整理和播放视频、音乐，提供媒体库、搜索与收藏。链接打开的是公开源码版。',
      tags: ['Java', 'Spring MVC', 'MyBatis'],
      links: [
        { label: '查看公开源码', href: 'https://github.com/gangqipengye-hub/MeTube-Public' },
        { label: '查看公开验收记录', href: 'https://github.com/gangqipengye-hub/MeTube-Public/blob/main/docs/verification.md' },
      ],
    },
    {
      title: 'Kotomino', kind: '线性代数工作台 · 网页与 Android', slug: 'kotomino', accent: '#ceb3ff',
      image: { src: 'assets/portfolio/kotomino.svg', alt: '矩阵把方形区域变换为平行四边形的示意图' },
      coverNote: '矩阵变换 · 图解示意',
      teaser: '算出矩阵的结果，再看它怎样把方格拉成平行四边形。',
      caseStudy: {
        problem: '算出一个矩阵的结果后，单看数字很难知道哪些方向保持不变、哪些向量被拉长。我想让输入、计算结果和变换图能在同一个工作台里对照。',
        implementation: [
          '网页工作台支持输入二阶矩阵、查看特征向量，并拖动滑块观察单位方格如何变形。',
          'Android 版打包了工作台，可通过系统图片选择器导入截图并识别矩阵。',
        ],
        verification: '网页工作台可用公开源码和原图对照。Android 的截图识别有项目说明，真机实测待核验。',
        evidence: [
          {
            label: '核对网页工作台原图',
            href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator/blob/911167f32c0eb23724df776069b69d1271be3fc0/docs/copyright/screenshots/11-eigen-diagram.png',
          },
          {
            label: '查看网页与 Android 说明',
            href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator/blob/911167f32c0eb23724df776069b69d1271be3fc0/README.md',
          },
        ],
      },
      exhibit: {
        src: 'assets/portfolio/kotomino-workbench.webp',
        alt: 'Kotomino 网页工作台左侧是二阶矩阵输入，右侧是网格与特征方向。',
        caption: '网页工作台实拍 · 左边输入矩阵，右边看向量如何变化。',
      },
      summary: '支持矩阵计算与可视化，把行列式、秩和线性变换放进同一个工作台。',
      tags: ['Android', 'React', '线性代数'],
      links: [{ label: '查看源码', href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator' }],
    },
    {
      title: '剑与魔法：黑·天际线', kind: '幻想调查 RPG', slug: 'sword-and-magic', accent: '#ffd194',
      image: { src: 'assets/portfolio/sluice.svg', alt: '绘有水闸、西阀与东侧通道的灾后水道示意图' },
      coverNote: '灰橡镇 · 水闸示意',
      featureLabel: '剑与魔法',
      teaser: '事故簿只记着两人获救，一张沾泥的字条却说还有第三个人活着。',
      caseStudy: {
        problem: '事故簿只记着两人获救，字条却说还有第三个人活着。',
        implementation: [
          '把救援和调查写进同一条支线。救援中的选择会影响后续线索，玩家再根据证词追查第三人的下落。',
        ],
        verification: '开场剧本和公开仓库可以对照故事分支与事件实现。',
      },
      summary: '在灾后小镇寻找失踪者，让调查、救援和证词的选择影响后续剧情。',
      tags: ['RPG Maker MV', '分支叙事'],
      links: [
        { label: '读开场剧本（含解法）', href: 'https://github.com/gangqipengye-hub/SwordAndMagic/blob/main/剧本-那晚没有钟声.md' },
        { label: '查看源码', href: 'https://github.com/gangqipengye-hub/SwordAndMagic' },
      ],
    },
  ],
  contact: [], // 示例：{ label: '邮箱', href: 'mailto:hello@example.com' }
};
