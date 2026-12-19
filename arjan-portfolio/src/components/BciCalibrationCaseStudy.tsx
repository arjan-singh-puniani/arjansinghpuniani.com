import { TrialDiagram } from "./TrialDiagram";
import { publications } from "@/content/publications";
import Image from "next/image";
import Link from "next/link";
import { DiagramSequence } from "./DiagramSequence";
import styles from "./BciCalibrationCaseStudy.module.css";

const experimentFacts = [
  ["3", "implanted BCI participants"],
  ["6–8", "stimulating channels per participant"],
  ["2–8 min", "per gamified or traditional task"],
  ["1–3 h", "typical experimental session"],
  ["6 items", "post-task engagement survey"],
];

const systemSteps = [
  ["Select channel", "Choose a spatially representative intracortical stimulation channel."],
  ["Run 2AFC trial", "Deliver the same two-alternative forced-choice detection-threshold paradigm."],
  ["Present game layer", "Replace sparse visual cues with an arcade-style stimulus and immediate feedback."],
  ["Capture response", "The participant reports which interval contained the perceived stimulation."],
  ["Estimate threshold", "Compare psychophysical detection-threshold data across task conditions."],
  ["Measure experience", "Use a short post-task survey to compare engagement, fatigue, reward, and motivation."],
] as const;

export function BciCalibrationCaseStudy() {
  return (
    <article className={styles.page}>
      <section className={styles.hero}>
        <div className={`shell ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <Link className={styles.backLink} href="/work">← Back to work</Link>
            <p className={styles.eyebrow}>RNEL · HUMAN BCI RESEARCH · 2022–2024</p>
            <h1>Gamified BCI calibration</h1>
            <p className={styles.heroThesis}>
              An arcade-style task for measuring intracortical stimulation detection thresholds.
            </p>
            <p className={styles.heroBody}>
              At Pitt, I redesigned the cues and tablet responses for a repeated sensory test. Three participants with implanted interfaces reported which of two intervals they thought contained the stimulation. Our working manuscript compares engagement and detection thresholds across both versions.
            </p>
            <div className={styles.heroMeta} role="group" aria-label="Project details">
              <div><span>Role</span><strong>BCI researcher</strong></div>
              <div><span>Setting</span><strong>Rehab Neural Engineering Labs</strong></div>
              <div><span>Focus</span><strong>Psychophysics · ICMS · human factors</strong></div>
            </div>
          </div>

          <figure className={styles.heroFigure}>
            <TrialDiagram />
            <figcaption>Illustrative trial, timing simplified. The diagram shows the stimulus for the reader. The participant had to identify the interval by sensation.</figcaption>
          </figure>
        </div>
      </section>

      <section className={styles.section}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>01 / THE PROBLEM</span>
            <h2>Problem: repetitive detection-threshold trials</h2>
          </div>
          <div className={styles.twoCol}>
            <p className={styles.lede}>
              Detection-threshold calibration asks a participant to repeat carefully controlled perceptual
              judgments so the research system can estimate the minimum intracortical stimulation amplitude
              that is reliably perceived.
            </p>
            <p>
              The measurement is valuable precisely because the task is constrained and repetitive. But that
              repetition can also create a human-factors problem: fatigue, disengagement, and frustration can
              make necessary research sessions harder to sustain. The design challenge was therefore to improve
              the experience without silently changing the experiment.
            </p>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.darkSection}`}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>02 / THE DESIGN QUESTION</span>
            <h2>Method: retain the two-interval detection task</h2>
          </div>
          <div className={styles.questionCard}>
            <p>
              <strong>Design constraint:</strong> preserve the same two-alternative forced-choice detection
              logic while changing the cues, response flow, feedback, and sense of agency around it.
            </p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>03 / BEFORE → AFTER</span>
            <h2>Implementation: arcade cues and tablet responses</h2>
          </div>

          <div className={styles.compareGrid}>
            <article className={styles.conditionCard}>
              <p className={styles.conditionLabel}>Traditional calibration</p>
              <h3>Sparse 2AFC task</h3>
              <div className={styles.trialStrip} role="img" aria-label="Traditional two-alternative forced-choice trial">
                <div className={styles.crossCue} aria-hidden="true">+</div>
                <span>Interval 1</span>
                <i>delay</i>
                <span>Interval 2</span>
                <b>Report 1 or 2</b>
              </div>
              <ul>
                <li>Minimal visual cues</li>
                <li>Repeated center-out style perceptual judgments</li>
                <li>Response entered into the psychophysics workflow</li>
              </ul>
            </article>

            <div className={styles.invariant}>
              <span>MEASUREMENT INVARIANT</span>
              <strong>Same underlying 2AFC detection-threshold question</strong>
              <p>Which interval contained the perceived intracortical stimulation?</p>
            </div>

            <article className={`${styles.conditionCard} ${styles.gameCard}`}>
              <p className={styles.conditionLabel}>Gamified calibration</p>
              <h3>Arcade-style 2AFC task</h3>
              <div className={styles.trialStrip} role="img" aria-label="Gamified two-alternative forced-choice trial">
                <div className={styles.alienCue} aria-hidden="true"><i /><i /><i /></div>
                <span>Interval 1</span>
                <i>delay</i>
                <span>Interval 2</span>
                <b>Tablet response + feedback</b>
              </div>
              <ul>
                <li>Animated game-like cues and progress</li>
                <li>Direct tablet response</li>
                <li>Immediate success or error feedback</li>
              </ul>
            </article>
          </div>

          <figure className={styles.protocolFigure}>
            <Image
              src="/images/research/rnel-gamified-task-timing.webp"
              alt="Experimental timeline comparing non-gamified and gamified two-alternative forced-choice task screens across interval one, variable delay, interval two, and participant response"
              width={904}
              height={594}
              sizes="(max-width: 900px) 100vw, 980px"
            />
            <figcaption>
              Study timing and participant-screen sequence. The stimulation interval structure is held constant while the participant-facing task changes.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className={`${styles.section} ${styles.systemSection}`}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>04 / THE SYSTEM</span>
            <h2>Experimental workflow</h2>
          </div>
          <p className={styles.systemNote}>
            This diagram follows the experimental pipeline used in the study, from channel selection and
            2AFC trials through response capture, threshold estimation, and participant experience.
          </p>
          <DiagramSequence label="BCI experimental workflow" steps={systemSteps} />
        </div>
      </section>

      <section className={styles.section}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>05 / EXPERIMENT</span>
            <h2>Within-participant comparison</h2>
          </div>

          <div className={styles.factGrid}>
            {experimentFacts.map(([value, label]) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>

          <div className={styles.protocolGrid}>
            <div>
              <span className={styles.smallLabel}>CONDITION ORDER</span>
              <p>Gamified versus non-gamified task order was randomized by coin flip to reduce order effects.</p>
            </div>
            <div>
              <span className={styles.smallLabel}>REPETITION</span>
              <p>Channels were tested repeatedly across days so the two task conditions could be compared within the same research workflow.</p>
            </div>
            <div>
              <span className={styles.smallLabel}>QUESTIONNAIRE</span>
              <p>A six-item, five-point survey sampled fatigue, attractiveness, absorption, reward, frustration, and motivation.</p>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.darkSection}`}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>06 / WHAT I BUILT</span>
            <h2>My contribution</h2>
          </div>

          <div className={styles.contributionGrid}>
            <article>
              <span>01</span>
              <h3>Task redesign</h3>
              <p>Reframed a repetitive ICMS detection task around an arcade-style interaction while preserving the psychophysical question.</p>
            </article>
            <article>
              <span>02</span>
              <h3>Game layer</h3>
              <p>Worked within a Pygame-based research interface using animated cues, progress, challenge, and feedback.</p>
            </article>
            <article>
              <span>03</span>
              <h3>Response flow</h3>
              <p>Integrated a direct tablet response path so the participant could report the perceived interval inside the gamified workflow.</p>
            </article>
            <article>
              <span>04</span>
              <h3>Analysis</h3>
              <p>Compared participant-reported engagement and psychophysical threshold behavior across gamified and traditional conditions.</p>
            </article>
          </div>

          <p className={styles.collaborationNote}>
            I worked on task redesign, participant-facing interaction, tablet response flow, and analysis. The manuscript credits Chantal Verbaarschot, Charles Greenspon, Hannah Higgins, Sliman Bensmaia, and Robert Gaunt alongside me. The study methods and findings are collaborative work.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>07 / PRELIMINARY FINDINGS</span>
            <h2>Preliminary engagement and threshold results</h2>
          </div>

          <div className={styles.findingsGrid}>
            <article className={styles.finding}>
              <span className={styles.badge}>WORKING MANUSCRIPT</span>
              <h3>Participant experience</h3>
              <p>
                Each participant gave the game higher ratings on at least two survey items. The items differed across people. The six questions covered both positive experiences, such as motivation, and burdens, such as fatigue. A higher score means something different for each question.
              </p>
            </article>
            <article className={styles.finding}>
              <span className={styles.badge}>MEASUREMENT CHECK</span>
              <h3>Psychophysical threshold</h3>
              <p>
                We found no statistically significant overall difference in detection thresholds between the two tasks. Results varied across electrodes. We tested six to eight channels per person, but the participant count was still three.
              </p>
            </article>
          </div>

          <div className={styles.boundary}>
            <strong>What would establish equivalence?</strong>
            <p>Before collecting data, define the largest threshold change that would still be acceptable for calibration. Then estimate the difference between tasks, accounting for repeated measurements within each participant. To support equivalence, the entire confidence interval would need to fall inside those bounds.</p>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.practiceSection}`}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>08 / RESEARCH IN PRACTICE</span>
            <h2>Design implications</h2>
          </div>
          <div className={styles.practiceGrid}>
            <p className={styles.lede}>
              For repeated calibration sessions, I used animated cues, direct tablet responses, and immediate feedback to make the task easier to follow. The study compared participant experience as well as detection thresholds.
            </p>
            <blockquote>
              The study retained the two-interval trial structure while changing the visual cues and response interface.
            </blockquote>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>09 / TEAM</span>
            <h2>Research collaborators</h2>
          </div>
          {publications.filter(paper => paper.status === "working" && paper.title.includes("psychophysical")).map(paper =>
            <div className={styles.practiceGrid} key={paper.title}>
              <p className={styles.lede}>{paper.authors}</p>
              <p><cite>{paper.title}</cite><br />{paper.year} · {paper.venue} · {paper.role}</p>
            </div>
          )}
        </div>
      </section>

      <section className={`${styles.section} ${styles.evidenceSection}`}>
        <div className="shell">
          <div className={styles.sectionHead}>
            <span>10 / SCOPE + SOURCES</span>
            <h2>Evidence and limitations</h2>
          </div>

          <div className={styles.bottomGrid}>
            <div className={styles.limitations}>
              <h3>Open questions</h3>
              <ul>
                <li>The research involved a small number of implanted BCI participants.</li>
                <li>The novelty of a gamified task may diminish with repeated exposure.</li>
                <li>A tablet response interface may not generalize to participants without usable upper-extremity movement.</li>
                <li>Gamification adds implementation complexity and does not automatically improve every outcome.</li>
                <li>The statistical summary comes from a working manuscript. Peer-reviewed publication and formal equivalence testing are not established here.</li>
              </ul>
            </div>

            <div className={styles.evidenceCards}>
              <article>
                <span>RESEARCH ARTIFACT</span>
                <h3>2023 technical talk</h3>
                <p>My presentation covered the two intervals, tablet response and questionnaire. The timing diagram above shows how the two interfaces differed.</p>
              </article>
              <article>
                <span>WORKING MANUSCRIPT</span>
                <h3>Methods and preliminary analyses</h3>
                <p>The 2024 manuscript is the source for the study results. The public record lists authorship and scope. The full manuscript and participant data are unavailable here.</p>
                <Link href="/research#publications">View the research record</Link>
              </article>
            </div>
          </div>

          <div className={styles.related}>
            <Link href="/research">Research and publications ↗</Link>
            <Link href="/work">All work ↗</Link>
          </div>
        </div>
      </section>
    </article>
  );
}
