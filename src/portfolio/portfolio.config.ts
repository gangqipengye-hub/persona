export interface PortfolioLink {
  label: string;
  href: string;
}

export interface PortfolioProject {
  title: string;
  kind: string;
  summary: string;
  mark: string;
  slug?: string;
  featureLabel?: string;
  teaser?: string;
  highlights?: readonly string[];
  accent?: string;
  tags?: readonly string[];
  image?: { src: string; alt: string };
  coverNote?: string;
  brief?: string;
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
  introduction: '把想法变成可用的软件、可玩的游戏，也把过程记录下来。',
  accent: '#f5253d',
  biography: [
    '这里可以写你是谁、擅长什么，以及近期最想解决的问题。',
    '可以补上自己的职责、成果、学习方向，或你想找的合作机会。',
  ],
  featuredProjects: ['metube', 'kotomino', 'sword-and-magic'],
  projects: [
    {
      title: 'MeTube', kind: '本地流媒体平台', mark: 'MT', slug: 'metube', accent: '#9ce9cd',
      image: { src: 'assets/portfolio/metube.svg', alt: '媒体库、播放器与影片条带的插画' },
      coverNote: '媒体库 · 界面示意',
      teaser: '在一个本地媒体库里找片、收藏和播放。',
      brief: '不必在文件夹里一个个找。打开本地媒体库，就能从“有哪些片”走到“现在播放哪一部”。',
      highlights: ['统一浏览本地视频和音乐', '用搜索、收藏和播放列表整理媒体', '公开源码版附有验证记录'],
      summary: '在本地整理和播放视频、音乐，提供媒体库、搜索与收藏。链接打开的是公开源码版。',
      tags: ['Java', 'Spring MVC', 'MyBatis'],
      links: [{ label: '查看公开源码', href: 'https://github.com/gangqipengye-hub/MeTube-Public' }],
    },
    {
      title: 'Kotomino', kind: '安卓线性代数计算器', mark: 'K', slug: 'kotomino', accent: '#ceb3ff',
      image: { src: 'assets/portfolio/kotomino.svg', alt: '矩阵把方形区域变换为平行四边形的示意图' },
      coverNote: '矩阵变换 · 图解示意',
      teaser: '算出矩阵的结果，再看它怎样把方格拉成平行四边形。',
      brief: '不只显示矩阵算出来的数，还能把变换画出来：看一组向量怎样旋转、拉伸，以及哪些方向保持不变。',
      exhibit: {
        src: 'assets/portfolio/kotomino-workbench.webp',
        alt: 'Kotomino 网页工作台：左边输入二阶矩阵，右边显示特征向量与线性变换图解。',
        caption: '网页工作台实拍 · 输入二阶矩阵，查看特征向量与变换图解',
      },
      highlights: ['输入矩阵，计算行列式、秩和逆矩阵', '通过图解观察线性变换', 'Android 版支持截图识别输入'],
      summary: '支持矩阵计算与可视化，把行列式、秩和线性变换放进同一个工作台。',
      tags: ['Android', 'React', '线性代数'],
      links: [{ label: '查看源码', href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator' }],
    },
    {
      title: '剑与魔法：黑·天际线', kind: '幻想调查 RPG', mark: 'S/M', slug: 'sword-and-magic', accent: '#ffd194',
      image: { src: 'assets/portfolio/sluice.svg', alt: '绘有水闸、西阀与东侧通道的灾后水道示意图' },
      coverNote: '灰橡镇 · 水闸示意',
      featureLabel: '剑与魔法',
      teaser: '事故簿只记着两人获救，一张沾泥的字条却说还有第三个人活着。',
      brief: '事故簿只记着两人获救，一张沾泥的字条却说还有第三个人活着。你怎么接近水闸，会改变救援；你如何处置证词，会改变后续故事。',
      highlights: ['调查洪水后失踪者的下落', '在举盾救援与阀门泄压之间选择路线', '证词是否公开会改变后续剧情'],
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
