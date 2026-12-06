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
  name?: string;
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
  brand: 'PORTFOLIO',
  headline: '我的项目与作品',
  introduction: '我做过三个项目。MeTube 帮人整理本地视频，Kotomino 把矩阵变换画出来，《剑与魔法》让玩家循着线索追查洪水后的失踪者。',
  accent: '#f5253d',
  featuredProjects: ['kotomino', 'metube', 'sword-and-magic'],
  projects: [
    {
      title: 'MeTube', kind: '本地媒体库', slug: 'metube', accent: '#9ce9cd',
      image: { src: 'assets/portfolio/metube.svg', alt: '媒体库、播放器与影片条带的插画' },
      coverNote: '媒体库 · 界面示意',
      teaser: '整理本地视频的重点片段，把来自不同视频的时间段存进同一份合集。',
      caseStudy: {
        problem: '我想把分散在不同视频里的重点片段放到同一张清单里，回看时能找到出处和时间。',
        implementation: [
          '在本地媒体库选一个视频，给要留下的片段标记开始和结束时间，加入合集并保存。之后打开合集，就能按条目找到原视频和对应的时间范围。',
        ],
        verification: '公开源码里能核对选视频、标时间和保存合集的流程。验收记录列出了公开版的测试范围。',
        evidence: [
          { label: '查看片段合集源码', href: 'https://github.com/gangqipengye-hub/MeTube-Public/blob/main/src/main/webapp/static/js/clip-collections.js' },
        ],
      },
      summary: '给本地视频标出重点片段，把不同视频的时间段存进同一份合集。',
      tags: ['Java', 'Spring MVC', 'MyBatis'],
      links: [
        { label: '查看公开源码', href: 'https://github.com/gangqipengye-hub/MeTube-Public' },
        { label: '查看公开验收记录', href: 'https://github.com/gangqipengye-hub/MeTube-Public/blob/main/docs/verification.md' },
      ],
    },
    {
      title: 'Kotomino', kind: '矩阵计算工作台', slug: 'kotomino', accent: '#ceb3ff',
      image: { src: 'assets/portfolio/kotomino.svg', alt: '矩阵把方形区域变换为平行四边形的示意图' },
      coverNote: '矩阵变换 · 图解示意',
      teaser: '输入矩阵、查看计算结果，再拖动滑块看方格如何变形。',
      caseStudy: {
        problem: '我想回答学矩阵时常遇到的问题。算出一组数字后，怎么知道它把原来的图形变成了什么样？',
        implementation: [
          '在左侧输入二阶矩阵，点「开始计算」，再从右侧切到图解。用截图里这组输入拖动滑块，可以看到方格的横边被拉长，竖边向右倾斜。',
        ],
        verification: '下面这张图来自网页工作台，公开原图和源码可以对照。项目说明列出了 Android 的截图导入功能，真机实测待核验。',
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
        caption: '网页工作台截图 · 左边填矩阵，右边看方格和向量如何变化。',
      },
      summary: '计算矩阵的结果，再拖动图解滑块看单位方格怎样一步步变形。',
      tags: ['Android', 'React', '线性代数'],
      links: [{ label: '查看源码', href: 'https://github.com/gangqipengye-hub/linear-algebra-calculator' }],
    },
    {
      title: '剑与魔法：黑·天际线', kind: '幻想调查 RPG', slug: 'sword-and-magic', accent: '#ffd194',
      image: { src: 'assets/portfolio/sluice.svg', alt: '绘有水闸、西阀与东侧通道的灾后水道示意图' },
      coverNote: '灰橡镇 · 水闸示意',
      featureLabel: '剑与魔法',
      teaser: '在洪水过后追查失踪者。对照现场和证词，决定如何归档。',
      caseStudy: {
        problem: '名册上只有两人，但一张字条说第三个人还活着。我想让玩家自己判断哪份记录可信。',
        implementation: [
          '玩家到旧引水所查名册和现场痕迹，再对照证词。回到公会后，玩家选择如何归档，随后会听到不同的回访对白。',
        ],
        verification: '开场剧本可以核对调查过程和归档分支，公开仓库也提供故事逻辑源码。',
      },
      summary: '追查洪水后失踪者的下落，再决定如何归档。结案选择会影响回访对白。',
      tags: ['RPG Maker MV', '分支叙事'],
      links: [
        { label: '读开场剧本（含解法）', href: 'https://github.com/gangqipengye-hub/SwordAndMagic/blob/main/剧本-那晚没有钟声.md' },
        { label: '查看源码', href: 'https://github.com/gangqipengye-hub/SwordAndMagic' },
      ],
    },
  ],
};
