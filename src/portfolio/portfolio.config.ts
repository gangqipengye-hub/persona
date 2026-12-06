export interface PortfolioLink {
  label: string;
  href: string;
}

export interface PortfolioProject {
  title: string;
  kind: string;
  summary: string;
  mark: string;
  tags?: readonly string[];
  image?: { src: string; alt: string };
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
  projects: [
    {
      title: 'MeTube', kind: '本地流媒体平台', mark: 'MT',
      summary: '在本地整理和播放视频、音乐，提供媒体库、搜索与收藏。链接打开的是公开源码版。',
      tags: ['Java', 'Spring MVC', 'MyBatis'],
      links: [{ label: '查看公开源码', href: 'https://github.com/gangqipengye-hub/MeTube-Public' }],
    },
    {
      title: 'Kotomino', kind: '安卓线性代数计算器', mark: 'K',
      summary: '支持矩阵计算与可视化，把行列式、秩和线性变换放进同一个工作台。',
      tags: ['Android', 'React', '线性代数'],
      links: [{ label: '查看源码', href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator' }],
    },
    {
      title: '剑与魔法：黑·天际线', kind: '幻想调查 RPG', mark: 'S/M',
      summary: '在灾后小镇寻找失踪者，让调查、救援和证词的选择影响后续剧情。',
      tags: ['RPG Maker MV', '分支叙事'],
      links: [{ label: '查看源码', href: 'https://github.com/gangqipengye-hub/SwordAndMagic' }],
    },
  ],
  contact: [], // 示例：{ label: '邮箱', href: 'mailto:hello@example.com' }
};
