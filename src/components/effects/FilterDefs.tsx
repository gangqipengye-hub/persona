import { useConfig } from '../../app/ConfigProvider';
import { hexToRgb } from '../../utils/color';

export default function FilterDefs() {
  const { config } = useConfig();
  const primary = hexToRgb(config.theme.colors.primary);
  const light = hexToRgb(config.theme.colors.foreground);

  const table = (channel: 'r' | 'g' | 'b') =>
    `${(primary[channel] / 255).toFixed(3)} ${(light[channel] / 255).toFixed(3)}`;

  return (
    <svg className="svg-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="pc-duotone" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0.33 0.33 0.33 0 0
                    0.33 0.33 0.33 0 0
                    0.33 0.33 0.33 0 0
                    0 0 0 1 0"
            result="gray"
          />
          <feComponentTransfer in="gray">
            <feFuncR type="table" tableValues={table('r')} />
            <feFuncG type="table" tableValues={table('g')} />
            <feFuncB type="table" tableValues={table('b')} />
          </feComponentTransfer>
        </filter>
        <filter id="pc-rough" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.06" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}
