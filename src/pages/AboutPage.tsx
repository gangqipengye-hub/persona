import '../styles/route/common.css';
import '../styles/route/about.css';
import PageShell from '../components/layout/PageShell';
import PageMasthead from '../components/layout/PageMasthead';
import PageFooter from '../components/layout/PageFooter';
import { useConfig } from '../app/ConfigProvider';
import { ART, ART_DIMENSIONS } from '../assets';
import { ArrowUpRight } from '../components/ui/Icons';

const REFERENCES = [
  { name: 'ffaneto / persona5-website-theme', url: 'https://github.com/ffaneto/persona5-website-theme', use: 'motion pacing study' },
  { name: 'acomarcho / persona-5-chatbot', url: 'https://github.com/acomarcho/persona-5-chatbot', use: 'clip-path study' },
  { name: 'ant-8 / persona-menu', url: 'https://github.com/ant-8/persona-menu', use: 'menu state study' },
  { name: 'bruhdev1290 / persona-5-style-portfolio', url: 'https://github.com/bruhdev1290/persona-5-style-portfolio', use: 'layout study' },
];

export default function AboutPage() {
  const { config } = useConfig();

  return (
    <PageShell pageName="about" className="about-page">
      <div className="page-bound">
        <PageMasthead
          index="05"
          kicker="STUDIO NOTES / THE CUTTING ROOM"
          title="ABOUT"
          accent="THE CUT"
          jp="档案"
          intro="A fan-made P5 × CLANNAD crossover stage. Built on the supplied edit pack, an original interface system, and a deep respect for the grammar of impossible menus."
        >
          <a className="btn btn--primary" href={`mailto:${config.content.contactEmail}`}>
            OPEN A LINE
            <ArrowUpRight />
          </a>
        </PageMasthead>

        <div className="about-grid">
          <figure className="about-figure" data-enter>
            <div className="about-figure__frame">
              <img
                src={ART.tomoyoStandee}
                alt="Tomoyo Sakagami standee from the supplied P5 × CLANNAD edit pack."
                width={ART_DIMENSIONS.tomoyoStandee.width}
                height={ART_DIMENSIONS.tomoyoStandee.height}
              />
              <span className="about-figure__grain" aria-hidden="true" />
              <span className="about-figure__tag">FIG. A / GUEST FRAME</span>
            </div>
            <figcaption>
              <span>THE GUEST IS A GIFT.</span>
              <span>THE CUT IS OURS.</span>
            </figcaption>
          </figure>

          <div className="about-manifesto" data-enter>
            <span className="about-eyebrow">MANIFESTO / 001</span>
            <p className="about-manifesto__lead">{config.content.aboutManifesto}</p>
            <div className="about-signature">
              <span className="about-signature__mark">幻</span>
              <span>
                <strong>CHIEF EDITOR</strong>
                <i>THE CUTTING ROOM / 2026</i>
              </span>
            </div>
            <div className="about-index">
              <span><i>01</i> FAN WORK, NOT AFFILIATED</span>
              <span><i>02</i> EVERY FRAME CREDITED</span>
              <span><i>03</i> NO COMMERCIAL USE</span>
            </div>
          </div>
        </div>

        <section className="about-band" data-enter>
          <div className="about-band__quote">
            <span className="about-eyebrow">THE RULE</span>
            <p>“EVERY NIGHT IS A ROUGH CUT.<br /><em>MAKE IT LEGENDARY.</em>”</p>
            <span className="about-band__jp">把每一夜剪成传说</span>
          </div>
          <div className="about-band__method">
            <span className="about-eyebrow">THE METHOD</span>
            <ol>
              <li>
                <span>01</span>
                <p><strong>FIND THE FRAME</strong> A single image that refuses to leave the room.</p>
              </li>
              <li>
                <span>02</span>
                <p><strong>CUT AGAINST TIME</strong> Remove everything the story can survive without.</p>
              </li>
              <li>
                <span>03</span>
                <p><strong>LEAVE A SCAR</strong> If the transition does not hurt a little, it is not finished.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="about-ledger" data-enter>
          <div className="about-ledger__col">
            <span className="about-eyebrow">BUILD NOTES</span>
            <p>
              React + TypeScript + Vite. GSAP drives the menu choreography, page entrances and the three
              transitions; Framer Motion handles dialogs and overlays. The theme, menu, copy, audio and
              image styles are all editable from Settings and persist in localStorage. Images live in
              IndexedDB.
            </p>
            <dl>
              <div><dt>STATUS</dt><dd>FAN WORK / NON-COMMERCIAL</dd></div>
              <div><dt>VERSION</dt><dd>1.0.0</dd></div>
              <div><dt>STACK</dt><dd>REACT / GSAP / FRAMER</dd></div>
              <div><dt>SOUND</dt><dd>RECORDED PACK + SYNTH LAYERS</dd></div>
            </dl>
          </div>

          <div className="about-ledger__col about-ledger__col--references">
            <span className="about-eyebrow">RESEARCH / NO CODE REUSED</span>
            <p>
              The four repositories studied during research carry no explicit license. They were read for
              interaction mechanics only; no source code or visual assets were copied from them. The site
              itself is an original React build with its own layout, motion timelines and copy.
            </p>
            <ul>
              {REFERENCES.map((reference) => (
                <li key={reference.name}>
                  <a href={reference.url} target="_blank" rel="noreferrer noopener">
                    <span>{reference.name}</span>
                    <i>{reference.use}</i>
                    <ArrowUpRight />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="about-ledger__col about-ledger__col--credits">
            <span className="about-eyebrow">CREDITS / RIGHTS</span>
            <dl>
              <div><dt>ARTWORK</dt><dd>SUPPLIED P5 × CLANNAD EDIT PACK</dd></div>
              <div><dt>CHARACTERS</dt><dd>P5 © ATLUS / SEGA · CLANNAD © KEY</dd></div>
              <div><dt>TYPE</dt><dd>DELA GOTHIC ONE + ZEN KAKU GOTHIC NEW / SIL OFL 1.1</dd></div>
              <div><dt>SOUND</dt><dd>PACK SFX + SYNTHESIS / BGM DEFAULT OFF</dd></div>
              <div><dt>UPLOADS</dt><dd>USER-OWNED / STORED LOCALLY ONLY</dd></div>
            </dl>
            <p className="about-ledger__small">
              Fan work, non-commercial. Not affiliated with or endorsed by ATLUS, SEGA, Key or Visual
              Arts. Promo cut, stills and character likenesses remain the property of their respective
              rights holders and are used here for a personal, non-profit demo. Rights holders may
              request removal via the contact address below.
            </p>
          </div>
        </section>

        <section className="about-contact" data-enter>
          <div>
            <span className="about-eyebrow">TRANSMISSION</span>
            <h2>HAVE A NIGHT<br /><em>WORTH CUTTING?</em></h2>
          </div>
          <a href={`mailto:${config.content.contactEmail}`} className="about-contact__mail">
            {config.content.contactEmail}
            <ArrowUpRight />
          </a>
          <span className="about-contact__coords" aria-hidden="true">35.6762° N / 139.6503° E</span>
        </section>

        <PageFooter />
      </div>
    </PageShell>
  );
}
