import type { CSSProperties, ReactNode } from 'react';

interface PageMastheadProps {
  index: string;
  kicker: string;
  title: string;
  accent: string;
  jp: string;
  intro: string;
  children?: ReactNode;
}

export default function PageMasthead({
  index,
  kicker,
  title,
  accent,
  jp,
  intro,
  children,
}: PageMastheadProps) {
  return (
    <header className="masthead" data-enter>
      <div className="masthead__bar">
        <span>FILE {index}</span>
        <span>{kicker}</span>
        <span className="masthead__jp">{jp}</span>
        <span className="masthead__barcode" aria-hidden="true" />
      </div>
      <div className="masthead__body">
        <div className="masthead__title-wrap">
          <h1
            className="masthead__title"
            data-page-focus
            tabIndex={-1}
            style={{ '--masthead-chars': Math.max(1, title.length) } as CSSProperties}
          >
            <span>{title}</span>
            <em>{accent}</em>
          </h1>
          <span className="masthead__slash" aria-hidden="true" />
        </div>
        <p className="masthead__intro">{intro}</p>
        {children && <div className="masthead__actions">{children}</div>}
      </div>
    </header>
  );
}
