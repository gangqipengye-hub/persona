import { useConfig } from '../../app/ConfigProvider';

export default function StatusTicker() {
  const { config } = useConfig();
  const text = config.content.ticker;

  return (
    <div className="ticker" role="presentation">
      <div className="ticker__label">
        <span className="ticker__dot" aria-hidden="true" />
        CUT FEED
      </div>
      <div className="ticker__viewport">
        <div className="ticker__track">
          <span className="ticker__text">{text}</span>
          <span className="ticker__text" aria-hidden="true">
            {text}
          </span>
        </div>
      </div>
      <div className="ticker__meta" aria-hidden="true">
        <span>NO. 001</span>
        <span className="ticker__barcode" />
      </div>
    </div>
  );
}
