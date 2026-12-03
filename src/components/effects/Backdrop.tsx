import { useImageLibrary } from '../../app/ImageLibraryProvider';
import { useConfig } from '../../app/ConfigProvider';

function Skyline() {
  return (
    <svg
      className="backdrop__city"
      viewBox="0 0 1440 320"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="currentColor">
        <path d="M0 320V210h44v-22h36v34h58V156h30v-26h22v26h42v92h48V128h16V96h24v32h20v82h54v-54h36v-20h14v20h52v66h40V108h26V72h18v36h26v120h48v-92h36V88h26v48h22v64h44v-50h30v-26h18v26h32v88h50V152h38v-30h22v30h44v62h40v-84h26V96h20v34h22v98h62v-58h30v-18h18v18h32v72h48V118h28V84h22v34h26v124h42v-72h34v-30h20v30h44v68h44v-42h28v-24h18v24h36v94h-1400Z" />
      </g>
      <g fill="var(--c-primary)" opacity="0.5">
        {Array.from({ length: 46 }).map((_, index) => {
          const x = 34 + ((index * 31) % 1370);
          const y = 168 + ((index * 47) % 118);
          return <rect key={index} x={x} y={y} width={index % 5 === 0 ? 9 : 4} height="3" />;
        })}
      </g>
      <g stroke="currentColor" strokeWidth="1" opacity="0.5">
        <path d="M1042 0v112l-60 48h122l-40-48V0" fill="none" />
        <path d="M148 0v96l-34 38h78l-26-38V0" fill="none" />
      </g>
    </svg>
  );
}

export default function Backdrop() {
  const { config } = useConfig();
  const { getImage } = useImageLibrary();
  const custom = getImage(config.background.imageId);

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop__base" />
      {custom && (
        <div
          className="backdrop__custom"
          style={{
            backgroundImage: `url(${custom.url})`,
            opacity: Math.max(0.08, 1 - config.background.dim / 100) * 0.72,
          }}
        />
      )}
      <div className="backdrop__sun" />
      <div className="backdrop__sun-line" />
      <div className="backdrop__grid" />
      <div className="backdrop__halftone backdrop__halftone--a" />
      <div className="backdrop__halftone backdrop__halftone--b" />
      <div className="backdrop__slash backdrop__slash--a" />
      <div className="backdrop__slash backdrop__slash--b" />
      <div className="backdrop__kanji">
        <span>幻</span>
        <span>影</span>
      </div>
      <Skyline />
      <div className="backdrop__fade" />
      <div className="backdrop__grain" />
    </div>
  );
}
