import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import OrthoShowcase, { orthoPreview } from "../OrthoShowcase";
import HospitalPlayer from "./HospitalPlayer";
import styles from "./hospital.module.css";
const description = "Play Ortho Lab’s interactive 3D fracture case or build and manage a miniature hospital.";
export const metadata = pageMetadata("/playground/hospitalsim", "hospitalSIM", description, orthoPreview);

export default function HospitalPage(){return <>
<header className={`shell ${styles.hero}`}><Link className={styles.back} href="/playground">← Playground</Link><h1>hospitalSIM</h1></header>
<div className="shell"><OrthoShowcase clinicHref="#clinic" /></div>
<section className={`shell ${styles.experience}`} id="clinic" aria-labelledby="clinic-title">
  <div className={styles.sectionHead}><h2 id="clinic-title">Run the hospital</h2><p className={styles.intro}>Set up reception, hire your first team and watch where patients start to wait.</p></div>
  <HospitalPlayer />
</section>
<section className={`shell ${styles.modes}`} aria-label="Ways to play">{[["01","Build","You have $9,000, no rooms and no staff. Once you open, each shift lasts 16 minutes. Open Land to see where you can expand."],["02","Follow","Follow a patient from check-in to the changing room and the GP. You earn a fee for each completed visit. As lines grow, check which pharmacist or specialist your patients need."],["03","Investigate","Try a different plan with the same arrivals, compare it with a saved checkpoint or visit the science workstation to open REPLISOME."]].map(([n,title,text])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{text}</p></article>)}</section>
<section className={`shell ${styles.notes}`}><div><p className="eyebrow">Engineering record</p><h2>Hospital simulation prototype</h2></div><div><p>I used substantial AI assistance to code the game, build and animate the Blender models, run tests and write the documentation. The source files record that work.</p><p>I made up the patients, care routines, timing and costs. Hand movements are approximate. No clinician has reviewed this prototype. I haven’t tested it with learners or established educational benefit or accessibility conformance.</p><p><Link href="/work/hospitalsim">Project record and limitations</Link> · <a href="/hospitalsim/docs/people-presence.html">First-minute film, animations and verification</a> · <Link href="/playground/replisome">Standalone REPLISOME</Link></p><p className={styles.small}>Device-local saves. No hospital gameplay analytics. JavaScript and WebGL required. Use the in-game device check on an actual iPhone; a desktop narrow viewport is not a phone benchmark.</p></div></section></>}
