import '../styles/route/common.css';
import '../styles/route/settings.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import PageShell from '../components/layout/PageShell';
import PageMasthead from '../components/layout/PageMasthead';
import PageFooter from '../components/layout/PageFooter';
import CharacterStage from '../components/character/CharacterStage';
import UploadDialog from '../components/gallery/UploadDialog';
import { useConfig } from '../app/ConfigProvider';
import { intentProps } from '../app/routeChunks';
import { useImageLibrary, type LibraryImage } from '../app/ImageLibraryProvider';
import { useCast, useCharacter, useCharacterStyle, useHeroCharacter } from '../hooks/useCast';
import { useTransition } from '../transitions/transitionContext';
import { warmTransitionArt } from '../transitions/transitionArt';
import { warmTransitionCue } from '../transitions/transitionCue';
import { MENU_PATHS } from '../content/menuRoutes';
import { THEME_PRESETS } from '../themes/presets';
import { DEFAULT_IMAGE_STYLE } from '../themes/defaultTheme';
import { CLIP_OPTIONS, FILTER_OPTIONS, downloadJson } from '../utils/imageProcessing';
import { normalizeHex } from '../utils/color';
import { audioEngine } from '../utils/audio';
import type {
  ImageStyle,
  MenuItemConfig,
  TransitionType,
} from '../themes/themeTypes';
import { ArrowRight, ArrowUpRight, CheckIcon, ChevronDown, ChevronUp, TrashIcon, UploadIcon } from '../components/ui/Icons';

type TabId = 'look' | 'content' | 'stage' | 'motion' | 'audio' | 'data';

const TABS: Array<{ id: TabId; label: string; jp: string }> = [
  { id: 'look', label: 'LOOK', jp: '色彩' },
  { id: 'content', label: 'WORDS & MENU', jp: '文案' },
  { id: 'stage', label: 'STAGE', jp: '舞台' },
  { id: 'motion', label: 'MOTION', jp: '动态' },
  { id: 'audio', label: 'AUDIO', jp: '声音' },
  { id: 'data', label: 'DATA', jp: '数据' },
];

const TRANSITION_OPTIONS: Array<{
  value: TransitionType;
  label: string;
  code: string;
  note: string;
}> = [
  { value: 'impact', label: 'IMPACT ZOOM', code: '01', note: 'SEED → FULL SCREEN SLAM' },
  { value: 'shatter', label: 'COMIC SHATTER', code: '02', note: 'TWENTY SHARDS FROM THE CLICK' },
  { value: 'diagonal', label: 'DIAGONAL WIPE', code: '03', note: 'SEVEN BANDS, STAGGERED' },
  { value: 'sns', label: 'SNS MESSAGE', code: '04', note: 'PHONE IN, NOTIFICATION, RED PULL' },
  { value: 'crowd', label: 'CROWD CROSSING', code: '05', note: 'THREE DEPTHS OF PEDESTRIANS CROSS' },
  { value: 'walk', label: 'CLOSE WALK', code: '06', note: 'A CLOSE FIGURE SWEEPS THE FRAME' },
  { value: 'think', label: 'THINK ZOOM', code: '07', note: 'IRIS CLOSES ON ONE EYE' },
  { value: 'curtain', label: 'CURTAIN CALL', code: '08', note: 'BLUE DRAPE FALLS, DOVES SCATTER' },
  { value: 'ripple', label: 'BLUE RIPPLE', code: '09', note: 'BLUE DISC + CONCENTRIC RINGS' },
  { value: 'slide', label: 'SCREEN SLIDE', code: '10', note: 'THREE SLABS SLIDE THE SCREEN' },
  { value: 'redcut', label: 'RED CUT', code: '11', note: 'A BLADE SPLITS THE RED FIELD' },
  { value: 'bleed', label: 'OTHERWORLD BLOOM', code: '12', note: 'BLOBS AND RINGS TAKE THE FRAME' },
  { value: 'battle', label: 'ENCOUNTER', code: '13', note: 'STREAKS, DIAMOND, ENCOUNTER' },
];

function Panel({
  index,
  title,
  sub,
  children,
}: {
  index: string;
  title: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-panel">
      <header className="settings-panel__head">
        <span className="settings-panel__index">{index}</span>
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
      </header>
      <div className="settings-panel__body">{children}</div>
    </section>
  );
}

function TextField({
  label,
  value,
  onChange,
  textarea = false,
  maxLength = 160,
  placeholder,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  maxLength?: number;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <label className={`field${textarea ? ' field--area' : ''}`}>
      <span className="field__label">
        {label}
        {hint && <i>{hint}</i>}
      </span>
      {textarea ? (
        <textarea
          className="field__input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          rows={4}
          placeholder={placeholder}
        />
      ) : (
        <input
          className="field__input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
        />
      )}
    </label>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  display?: string;
}) {
  return (
    <label className="range-field">
      <span className="field__label">
        {label}
        <i>{display ?? value}</i>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="switch-row">
      <span className="switch-row__copy">
        <strong>{label}</strong>
        {hint && <i>{hint}</i>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch" aria-hidden="true">
        <i />
      </span>
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="color-field">
      <span className="field__label">{label}</span>
      <span className="color-field__control">
        <input
          type="color"
          value={normalizeHex(value)}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          aria-label={`${label} color`}
        />
        <span className="color-field__hex">{normalizeHex(value)}</span>
      </span>
    </label>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented-field">
      <span className="field__label">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            data-active={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const {
    config,
    update,
    reset,
    importJson,
    exportJson,
    savedAt,
  } = useConfig();
  const { go } = useTransition();
  const { images, updateImage, removeImage } = useImageLibrary();
  const cast = useCast();
  const hero = useHeroCharacter();
  const [tab, setTab] = useState<TabId>('look');
  const [uploadOpen, setUploadOpen] = useState<'background' | 'gallery' | null>(null);
  const [styleTarget, setStyleTarget] = useState(config.hero.characterId);
  const styleCharacter = useCharacter(styleTarget);
  const style = useCharacterStyle(styleCharacter.id);
  const [notice, setNotice] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [resetArmed, setResetArmed] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);
  const menu = config.content.menu;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const flash = (message: string) => setNotice(message);

  const applyPreset = (preset: (typeof THEME_PRESETS)[number]) => {
    update({ theme: { name: preset.name, colors: preset.colors } });
    audioEngine.play('confirm');
  };

  const patchMenu = (id: MenuItemConfig['id'], patch: Partial<MenuItemConfig>) => {
    update({
      content: {
        menu: menu.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      },
    });
  };

  const moveMenu = (index: number, delta: number) => {
    const next = [...menu];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update({ content: { menu: next } });
    audioEngine.play('tick');
  };

  const updateStyle = (patch: Partial<ImageStyle>) => {
    update({ imageStyles: { [styleCharacter.id]: { ...style, ...patch } } });
  };

  const exportTheme = () => {
    downloadJson('phantom-cut-config.json', exportJson());
    flash('CONFIGURATION EXPORTED AS JSON.');
  };

  const runImport = (raw: string) => {
    const result = importJson(raw);
    if (result.ok) {
      setImportStatus('CONFIG IMPORTED AND APPLIED.');
      setImportText('');
      flash('CONFIGURATION IMPORTED.');
      audioEngine.play('confirm');
    } else {
      setImportStatus(result.error);
      audioEngine.play('error');
    }
  };

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    runImport(text);
  };

  const removeLibraryImage = async (image: LibraryImage) => {
    await removeImage(image.id);
    if (config.hero.characterId === `img:${image.id}`) {
      update({ hero: { characterId: 'char:rei' } });
    }
    if (config.background.imageId === image.id) {
      update({ background: { imageId: null } });
    }
    flash(`"${image.title}" REMOVED FROM LOCAL STORAGE.`);
    audioEngine.play('back');
  };

  const addBackground = async (image: LibraryImage) => {
    update({ background: { imageId: image.id } });
    flash('BACKDROP APPLIED.');
    setUploadOpen(null);
    audioEngine.play('confirm');
  };

  const resetAll = () => {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    reset();
    setResetArmed(false);
    flash('THEME RESET TO CRIMSON HEIST DEFAULTS.');
    audioEngine.play('impact');
  };

  const tabPanel = (() => {
    switch (tab) {
      case 'look':
        return (
          <>
            <Panel index="01" title="THEME PRESETS" sub="Swap the entire palette. Every layer, transition and portrait follows.">
              <div className="preset-grid">
                {THEME_PRESETS.map((preset) => {
                  const active = preset.name === config.theme.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      className="preset-card"
                      data-active={active}
                      onClick={() => applyPreset(preset)}
                    >
                      <span className="preset-card__swatches" aria-hidden="true">
                        <i style={{ background: preset.colors.primary }} />
                        <i style={{ background: preset.colors.secondary }} />
                        <i style={{ background: preset.colors.background }} />
                        <i style={{ background: preset.colors.foreground }} />
                      </span>
                      <span className="preset-card__name">{preset.name}</span>
                      <span className="preset-card__hex">{preset.colors.primary}</span>
                      {active && <span className="preset-card__check"><CheckIcon /></span>}
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel index="02" title="PALETTE" sub="The five anchors of the visual system. Contrast for primary is calculated automatically.">
              <div className="color-grid">
                <ColorField
                  label="PRIMARY / 主色"
                  value={config.theme.colors.primary}
                  onChange={(value) => update({ theme: { colors: { primary: value } } })}
                />
                <ColorField
                  label="SECONDARY / 辅色"
                  value={config.theme.colors.secondary}
                  onChange={(value) => update({ theme: { colors: { secondary: value } } })}
                />
                <ColorField
                  label="BACKGROUND / 底色"
                  value={config.theme.colors.background}
                  onChange={(value) => update({ theme: { colors: { background: value } } })}
                />
                <ColorField
                  label="FOREGROUND / 前景"
                  value={config.theme.colors.foreground}
                  onChange={(value) => update({ theme: { colors: { foreground: value } } })}
                />
              </div>
              <div className="settings-note">
                <span>CONTRAST CHECK</span>
                <p>
                  Primary text on buttons uses <code>--c-on-primary</code>; every surface, line and halftone
                  dot is derived from these four values in real time.
                </p>
              </div>
            </Panel>

            <Panel index="03" title="IDENTITY" sub="Names that appear in the header, ticker and footer.">
              <div className="field-grid">
                <TextField
                  label="THEME NAME"
                  value={config.theme.name}
                  onChange={(value) => update({ theme: { name: value } })}
                  maxLength={40}
                />
                <TextField
                  label="SITE TITLE"
                  value={config.content.siteTitle}
                  onChange={(value) => update({ content: { siteTitle: value } })}
                  maxLength={32}
                />
                <TextField
                  label="SITE SUBTITLE / 中文"
                  value={config.content.siteSubtitle}
                  onChange={(value) => update({ content: { siteSubtitle: value } })}
                  maxLength={30}
                />
                <TextField
                  label="CONTACT EMAIL"
                  value={config.content.contactEmail}
                  onChange={(value) => update({ content: { contactEmail: value } })}
                  maxLength={120}
                />
              </div>
            </Panel>
          </>
        );

      case 'content':
        return (
          <>
            <Panel index="01" title="HERO COPY" sub="The opening frame. Keep the lead under two sentences.">
              <div className="field-grid">
                <TextField
                  label="KICKER"
                  value={config.content.heroKicker}
                  onChange={(value) => update({ content: { heroKicker: value } })}
                  maxLength={60}
                />
                <TextField
                  label="NOTE / 中文短语"
                  value={config.content.heroNote}
                  onChange={(value) => update({ content: { heroNote: value } })}
                  maxLength={60}
                />
              </div>
              <TextField
                label="HERO LEAD"
                value={config.content.heroLead}
                onChange={(value) => update({ content: { heroLead: value } })}
                maxLength={240}
                textarea
                hint="shown beside the title"
              />
              <TextField
                label="TICKER STRIP"
                value={config.content.ticker}
                onChange={(value) => update({ content: { ticker: value } })}
                maxLength={300}
                textarea
              />
            </Panel>

            <Panel index="02" title="MANIFESTO" sub="Used on the About page. The narrator’s voice lives here.">
              <TextField
                label="ABOUT MANIFESTO"
                value={config.content.aboutManifesto}
                onChange={(value) => update({ content: { aboutManifesto: value } })}
                maxLength={1200}
                textarea
              />
            </Panel>

            <Panel index="03" title="MAIN MENU" sub="Rename, reorder, hide, or assign a different transition per destination.">
              <div className="menu-editor">
                <div className="menu-editor__head" aria-hidden="true">
                  <span>ORDER</span>
                  <span>LABEL / JP</span>
                  <span>CAPTION</span>
                  <span>CUT</span>
                  <span>LIVE</span>
                </div>
                {menu.map((item, index) => (
                  <div className="menu-editor__row" key={item.id} data-hidden={!item.visible}>
                    <div className="menu-editor__order">
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <button
                        type="button"
                        aria-label={`Move ${item.label} up`}
                        disabled={index === 0}
                        onClick={() => moveMenu(index, -1)}
                      >
                        <ChevronUp />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${item.label} down`}
                        disabled={index === menu.length - 1}
                        onClick={() => moveMenu(index, 1)}
                      >
                        <ChevronDown />
                      </button>
                    </div>
                    <div className="menu-editor__names">
                      <input
                        className="field__input"
                        value={item.label}
                        aria-label={`${item.label} label`}
                        maxLength={18}
                        onChange={(event) => patchMenu(item.id, { label: event.target.value })}
                      />
                      <input
                        className="field__input field__input--jp"
                        value={item.jp}
                        aria-label={`${item.label} Japanese label`}
                        maxLength={8}
                        onChange={(event) => patchMenu(item.id, { jp: event.target.value })}
                      />
                    </div>
                    <input
                      className="field__input menu-editor__sub"
                      value={item.sub}
                      aria-label={`${item.label} caption`}
                      maxLength={80}
                      onChange={(event) => patchMenu(item.id, { sub: event.target.value })}
                    />
                    <select
                      className="field__input menu-editor__select"
                      value={item.transition}
                      aria-label={`${item.label} transition`}
                      onChange={(event) =>
                        patchMenu(item.id, { transition: event.target.value as TransitionType })
                      }
                    >
                      {TRANSITION_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <label className="mini-toggle">
                      <input
                        type="checkbox"
                        checked={item.visible}
                        onChange={(event) => patchMenu(item.id, { visible: event.target.checked })}
                      />
                      <span aria-hidden="true" />
                      <em>{item.visible ? 'ON' : 'OFF'}</em>
                    </label>
                  </div>
                ))}
              </div>
            </Panel>
          </>
        );

      case 'stage':
        return (
          <>
            <Panel index="01" title="FEATURED SUBJECT" sub="Who appears on the Home stage and in the live preview.">
              <div className="cast-picker">
                {cast.map((character, index) => (
                  <button
                    key={character.id}
                    type="button"
                    className="cast-picker__card"
                    data-active={config.hero.characterId === character.id}
                    onClick={() => {
                      update({ hero: { characterId: character.id } });
                      setStyleTarget(character.id);
                      audioEngine.play('select');
                    }}
                  >
                    <span className="cast-picker__thumb">
                      <img src={character.image} alt="" loading="lazy" />
                    </span>
                    <span>
                      <i>{String(index + 1).padStart(2, '0')}</i>
                      <strong>{character.codename}</strong>
                      <em>{character.name}</em>
                    </span>
                    {config.hero.characterId === character.id && <span className="cast-picker__on">FEATURED</span>}
                  </button>
                ))}
                <button
                  type="button"
                  className="cast-picker__add"
                  {...intentProps(MENU_PATHS.characters, undefined, 'diagonal')}
                  onClick={() => go(MENU_PATHS.characters, { element: undefined, type: 'diagonal' })}
                >
                  <UploadIcon />
                  MANAGE CAST
                </button>
              </div>
            </Panel>

            <Panel index="02" title="IMAGE STYLE LAB" sub="Per-character crop, filter, frame and silhouette. Changes render instantly on the stage below.">
              <div className="style-lab">
                <div className="style-lab__preview">
                  <CharacterStage character={styleCharacter} variant="detail" introDelay={0} />
                  <span className="style-lab__preview-tag">PREVIEW / {styleCharacter.codename}</span>
                </div>
                <div className="style-lab__controls">
                  <label className="field">
                    <span className="field__label">EDITING SUBJECT</span>
                    <select
                      className="field__input"
                      value={styleCharacter.id}
                      onChange={(event) => setStyleTarget(event.target.value)}
                    >
                      {cast.map((character) => (
                        <option key={character.id} value={character.id}>
                          {character.name} / {character.codename}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Segmented
                    label="FILTER PRESET"
                    value={style.filter}
                    options={FILTER_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                    onChange={(value) => updateStyle({ filter: value })}
                  />
                  <Segmented
                    label="CUT SHAPE"
                    value={style.clip}
                    options={CLIP_OPTIONS}
                    onChange={(value) => updateStyle({ clip: value })}
                  />
                  <div className="range-grid">
                    <RangeField label="SCALE" value={style.scale} min={0.8} max={1.6} step={0.01} display={`${style.scale.toFixed(2)}×`} onChange={(value) => updateStyle({ scale: value })} />
                    <RangeField label="OFFSET X" value={style.offsetX} min={-35} max={35} step={1} display={`${style.offsetX}%`} onChange={(value) => updateStyle({ offsetX: value })} />
                    <RangeField label="OFFSET Y" value={style.offsetY} min={-35} max={35} step={1} display={`${style.offsetY}%`} onChange={(value) => updateStyle({ offsetY: value })} />
                    <RangeField label="ROTATE" value={style.rotate} min={-12} max={12} step={0.5} display={`${style.rotate}°`} onChange={(value) => updateStyle({ rotate: value })} />
                    <RangeField label="HALFTONE" value={style.halftone} min={0} max={60} step={1} onChange={(value) => updateStyle({ halftone: value })} />
                    <RangeField label="OUTLINE" value={style.outlineWidth} min={0} max={6} step={1} display={`${style.outlineWidth}px`} onChange={(value) => updateStyle({ outlineWidth: value })} />
                    <RangeField label="SHADOW" value={style.shadow} min={0} max={1} step={0.05} display={style.shadow.toFixed(2)} onChange={(value) => updateStyle({ shadow: value })} />
                  </div>
                  <div className="style-lab__row">
                    <ColorField
                      label="OUTLINE COLOR"
                      value={style.outlineColor}
                      onChange={(value) => updateStyle({ outlineColor: value })}
                    />
                    <Toggle
                      label="MIRROR PORTRAIT"
                      checked={style.flip}
                      onChange={(value) => updateStyle({ flip: value })}
                    />
                  </div>
                  <div className="style-lab__actions">
                    <button type="button" className="btn btn--ghost" onClick={() => updateStyle({ ...DEFAULT_IMAGE_STYLE })}>
                      RESET THIS SUBJECT
                    </button>
                    <button type="button" className="btn btn--line" {...intentProps(MENU_PATHS.characters, undefined, 'shatter')} onClick={() => go(MENU_PATHS.characters, { type: 'shatter' })}>
                      OPEN CAST PAGE
                      <ArrowUpRight />
                    </button>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel index="03" title="BACKDROP" sub="Layer a local photograph beneath the city silhouette and halftone field.">
              <div className="background-picker">
                <button
                  type="button"
                  className="background-picker__none"
                  data-active={config.background.imageId === null}
                  onClick={() => update({ background: { imageId: null } })}
                >
                  <span>NO BACKDROP</span>
                  <i>PURE VINYL</i>
                </button>
                {images.map((image) => (
                  <button
                    key={image.id}
                    type="button"
                    className="background-picker__item"
                    data-active={config.background.imageId === image.id}
                    onClick={() => update({ background: { imageId: image.id } })}
                    title={image.title}
                  >
                    <img src={image.url} alt="" loading="lazy" />
                    <span>{image.title}</span>
                  </button>
                ))}
                <button type="button" className="background-picker__upload" onClick={() => setUploadOpen('background')}>
                  <UploadIcon />
                  UPLOAD BACKDROP
                </button>
              </div>
              <RangeField
                label="BACKDROP DIM"
                value={config.background.dim}
                min={0}
                max={90}
                step={1}
                display={`${config.background.dim}%`}
                onChange={(value) => update({ background: { dim: value } })}
              />
            </Panel>
          </>
        );

      case 'motion':
        return (
          <>
            <Panel index="01" title="TRANSITION LANGUAGE" sub="The signature move. Every internal navigation is intercepted, covered, then revealed.">
              <div className="transition-picker">
                {TRANSITION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="transition-card"
                    data-active={config.theme.transition.type === option.value}
                    data-type={option.value}
                    onClick={() => {
                      update({ theme: { transition: { type: option.value } } });
                      /* Picking a type here is a promise to look at it: the preview button below
                         runs exactly this cover, and the sweep's raster is the biggest thing that
                         can still be put on the wire before it. */
                      warmTransitionArt(option.value);
                      warmTransitionCue(option.value);
                      audioEngine.play('select');
                    }}
                  >
                    <span className="transition-card__code">{option.code}</span>
                    <span className="transition-card__bars" data-kind={option.value} aria-hidden="true">
                      <i /><i /><i /><i />
                    </span>
                    <strong>{option.label}</strong>
                    <em>{option.note}</em>
                  </button>
                ))}
              </div>
              <RangeField
                label="TRANSITION DURATION"
                value={config.theme.transition.duration}
                min={600}
                max={1600}
                step={10}
                display={`${config.theme.transition.duration}ms`}
                onChange={(value) => update({ theme: { transition: { duration: value } } })}
              />
              <div className="settings-note">
                <span>MANAGER STATE</span>
                <p>
                  <code>idle → covering → covered → revealing → idle</code>. Rapid clicks are ignored while
                  a run is active; browser back and deep links pass through the same timeline.
                </p>
              </div>
            </Panel>

            <Panel index="02" title="MOTION SPEED & TEXTURE" sub="Tune the cut without breaking the composition.">
              <div className="range-grid">
                <RangeField
                  label="ANIMATION SPEED"
                  value={config.effects.animationSpeed}
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  display={`${config.effects.animationSpeed.toFixed(2)}×`}
                  onChange={(value) => update({ effects: { animationSpeed: value } })}
                />
                <RangeField
                  label="HALFTONE DENSITY"
                  value={config.effects.halftoneStrength}
                  min={0}
                  max={80}
                  step={1}
                  display={`${config.effects.halftoneStrength}%`}
                  onChange={(value) => update({ effects: { halftoneStrength: value } })}
                />
              </div>
              <div className="toggle-grid">
                <Toggle label="HALFTONE LAYER" hint="Dot fields on stage and background" checked={config.theme.effects.halftone} onChange={(value) => update({ theme: { effects: { halftone: value } } })} />
                <Toggle label="POINTER PARALLAX" hint="Character and plates follow the cursor" checked={config.theme.effects.parallax} onChange={(value) => update({ theme: { effects: { parallax: value } } })} />
                <Toggle label="PAPER PARTICLES" hint="Floating motes on canvas" checked={config.theme.effects.particles} onChange={(value) => update({ theme: { effects: { particles: value } } })} />
                <Toggle label="FILM GRAIN" hint="Static noise over the frame" checked={config.effects.grain} onChange={(value) => update({ effects: { grain: value } })} />
                <Toggle label="CUSTOM CURSOR" hint="Red ring + crosshair follow" checked={config.effects.cursor} onChange={(value) => update({ effects: { cursor: value } })} />
                <Toggle label="BACKGROUND MOTION" hint="Slow drift of city and sun" checked={config.effects.backgroundMotion} onChange={(value) => update({ effects: { backgroundMotion: value } })} />
              </div>
              <div className="settings-note settings-note--warn">
                <span>REDUCED MOTION</span>
                <p>
                  If your OS requests reduced motion, transitions collapse to a quiet veil and page entrances
                  become simple fades. The setting is respected on every page.
                </p>
              </div>
            </Panel>
          </>
        );

      case 'audio':
        return (
          <Panel index="01" title="SOUND ROOM" sub="Recorded impact, glass and P5 funk from the supplied pack; ticks and confirms are synthesized. BGM stays off until you ask for it.">
            <div className="toggle-grid">
              <Toggle label="INTERFACE SOUND" hint="Menu ticks, cut impacts, glass, errors" checked={config.audio.enabled} onChange={(value) => update({ audio: { enabled: value } })} />
              <Toggle label="AMBIENT BGM" hint="P5 funk loop from the pack, off by default" checked={config.audio.bgm} onChange={(value) => update({ audio: { bgm: value } })} />
            </div>
            <RangeField
              label="MASTER VOLUME"
              value={config.audio.volume}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(config.audio.volume * 100)}%`}
              onChange={(value) => update({ audio: { volume: value } })}
            />
            <div className="audio-test">
              <button
                type="button"
                className="btn btn--line"
                onClick={() => {
                  audioEngine.configure(true, config.audio.volume);
                  audioEngine.play('impact');
                }}
              >
                TEST IMPACT
              </button>
              <button
                type="button"
                className="btn btn--line"
                onClick={() => {
                  audioEngine.configure(true, config.audio.volume);
                  audioEngine.play('confirm');
                }}
              >
                TEST CONFIRM
              </button>
              <span>BROWSERS REQUIRE A GESTURE BEFORE AUDIO STARTS.</span>
            </div>
          </Panel>
        );

      case 'data':
        return (
          <>
            <Panel index="01" title="SAVE / EXPORT" sub="Configuration auto-saves to localStorage. Uploaded images are not embedded in JSON exports.">
              <div className="data-actions">
                <button type="button" className="btn btn--primary" onClick={exportTheme}>
                  EXPORT JSON
                  <ArrowUpRight />
                </button>
                <button type="button" className="btn btn--line" onClick={() => importFileRef.current?.click()}>
                  IMPORT JSON FILE
                </button>
                <input
                  ref={importFileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(event) => {
                    void onImportFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <span className="data-actions__status">
                  {savedAt ? `LAST SAVED ${new Date(savedAt).toLocaleTimeString('en-GB')}` : 'AUTOSAVE ARMED'}
                </span>
              </div>
              <label className="field field--area">
                <span className="field__label">PASTE CONFIG JSON</span>
                <textarea
                  className="field__input"
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  rows={6}
                  placeholder='{"version":1,...}'
                  spellCheck={false}
                />
              </label>
              <div className="data-actions">
                <button type="button" className="btn btn--line" disabled={!importText.trim()} onClick={() => runImport(importText)}>
                  APPLY PASTED JSON
                </button>
                {importStatus && <span className="data-actions__status">{importStatus}</span>}
              </div>
            </Panel>

            <Panel index="02" title="LOCAL IMAGE LIBRARY" sub="Manage uploads and where they appear. Removing a file clears it from the gallery, cast and backdrop.">
              <div className="library-toolbar">
                <button type="button" className="btn btn--line" onClick={() => setUploadOpen('gallery')}>
                  <UploadIcon />
                  ADD IMAGE
                </button>
                <span>{images.length} FILES / INDEXEDDB</span>
              </div>
              {images.length === 0 ? (
                <p className="settings-empty">NO LOCAL FILES YET. UPLOAD A PORTRAIT OR A FRAME TO BEGIN.</p>
              ) : (
                <div className="library-list">
                  {images.map((image) => (
                    <div className="library-row" key={image.id}>
                      <span className="library-row__thumb">
                        <img src={image.url} alt="" loading="lazy" />
                      </span>
                      <span className="library-row__meta">
                        <strong>{image.title}</strong>
                        <i>{image.width} × {image.height} {image.hasAlpha ? '/ ALPHA' : ''}</i>
                      </span>
                      <button
                        type="button"
                        className="chip"
                        data-active={image.inGallery}
                        onClick={() => void updateImage(image.id, { inGallery: !image.inGallery })}
                      >
                        GALLERY {image.inGallery ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        className="chip"
                        data-active={image.inCast}
                        onClick={() => void updateImage(image.id, { inCast: !image.inCast })}
                      >
                        CAST {image.inCast ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        className="library-row__delete"
                        aria-label={`Delete ${image.title}`}
                        onClick={() => void removeLibraryImage(image)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel index="03" title="RESET" sub="Return colours, copy, menu, effects and image styles to the original CRIMSON HEIST state. Local uploads are kept.">
              <div className="reset-row">
                <button type="button" className="btn btn--danger" onClick={resetAll}>
                  {resetArmed ? 'CONFIRM RESET — CLICK AGAIN' : 'RESET THEME'}
                </button>
                {resetArmed && (
                  <button type="button" className="btn btn--ghost" onClick={() => setResetArmed(false)}>
                    CANCEL
                  </button>
                )}
              </div>
            </Panel>
          </>
        );

      default:
        return null;
    }
  })();

  return (
    <PageShell pageName="settings" className="settings-page">
      <div className="page-bound">
        <PageMasthead
          index="06"
          kicker="CONTROL ROOM / MAKE IT YOURS"
          title="SETTINGS"
          accent="CONTROL"
          jp="控制"
          intro="Direct the look of this world. Every colour, word, transition and portrait is yours to cut. Changes save locally and apply instantly."
        >
          <span className={`settings-save${savedAt ? ' settings-save--on' : ''}`}>
            <span className="settings-save__dot" />
            {savedAt ? `SAVED ${new Date(savedAt).toLocaleTimeString('en-GB')}` : 'AUTOSAVE ARMED'}
          </span>
          <button type="button" className="btn btn--primary" onClick={exportTheme}>
            EXPORT
            <ArrowUpRight />
          </button>
        </PageMasthead>

        <div className="settings-layout">
          <div className="settings-main">
            <div className="settings-tabs" role="tablist" aria-label="Settings sections">
              {TABS.map((entry, index) => (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === entry.id}
                  aria-controls={`settings-${entry.id}`}
                  className="settings-tab"
                  data-active={tab === entry.id}
                  onClick={() => {
                    setTab(entry.id);
                    audioEngine.play('tick');
                  }}
                >
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{entry.label}</strong>
                  <i>{entry.jp}</i>
                </button>
              ))}
            </div>

            <div
              className="settings-tabs__panel"
              role="tabpanel"
              id={`settings-${tab}`}
              key={tab}
            >
              {tabPanel}
            </div>

            {notice && (
              <div className="settings-toast" role="status">
                <span>✓</span>
                {notice}
              </div>
            )}
          </div>

          <aside className="settings-preview">
            <header className="settings-preview__head">
              <span>LIVE FRAME</span>
              <i><span className="settings-preview__dot" /> LIVE</i>
            </header>
            <div className="settings-preview__screen">
              <span className="settings-preview__kicker">{config.content.heroKicker}</span>
              <strong className="settings-preview__title">{config.content.siteTitle}</strong>
              <span className="settings-preview__jp">{config.content.siteSubtitle}</span>
              <div className="settings-preview__menu">
                {menu.filter((item) => item.visible).slice(0, 5).map((item, index) => (
                  <span key={item.id} data-active={index === 1}>
                    <i>{String(index + 1).padStart(2, '0')}</i>
                    {item.label}
                  </span>
                ))}
              </div>
              <div className="settings-preview__char">
                <img src={hero.image} alt="" />
              </div>
              <span className="settings-preview__stamp">CUT / 001</span>
              <span className="settings-preview__halftone" aria-hidden="true" />
            </div>
            <div className="settings-preview__palette">
              <span style={{ background: config.theme.colors.primary }} />
              <span style={{ background: config.theme.colors.secondary }} />
              <span style={{ background: config.theme.colors.background }} />
              <span style={{ background: config.theme.colors.foreground }} />
              <em>{config.theme.name}</em>
            </div>
            <div className="settings-preview__stats">
              <div><span>TRANSITION</span><strong>{config.theme.transition.type.toUpperCase()}</strong></div>
              <div><span>SPEED</span><strong>{config.effects.animationSpeed.toFixed(2)}×</strong></div>
              <div><span>MENU</span><strong>{menu.filter((item) => item.visible).length} / {menu.length}</strong></div>
            </div>
            <p className="settings-preview__note">
              Preview updates instantly. Uploads stay in this browser; JSON exports contain configuration
              only.
            </p>
            <button
              type="button"
              className="btn btn--line settings-preview__btn"
              {...intentProps(MENU_PATHS.home, undefined, config.theme.transition.type)}
              onClick={(event) => go(MENU_PATHS.home, { element: event.currentTarget, type: config.theme.transition.type })}
            >
              SEE IT FULL SIZE
              <ArrowRight />
            </button>
          </aside>
        </div>

        <PageFooter />
      </div>

      <UploadDialog
        open={uploadOpen !== null}
        mode={uploadOpen ?? 'gallery'}
        onClose={() => setUploadOpen(null)}
        onAdded={(image) => {
          if (uploadOpen === 'background') {
            void addBackground(image);
          } else {
            addImageNotice(image);
          }
        }}
      />
    </PageShell>
  );

  function addImageNotice(image: LibraryImage) {
    setUploadOpen(null);
    flash(`"${image.title}" ADDED TO LOCAL LIBRARY.`);
    audioEngine.play('confirm');
  }
}
