import styles from "./TrialDiagram.module.css";

export function TrialDiagram() {
  return <svg className={styles.trial} viewBox="0 0 640 375" role="img" style={{display:"block", width:"100%", height:"auto", background:"#102e36"}}
    aria-label="Example trial. A pulse train occurs in the first of two intervals. After a variable delay and the second interval, the participant chooses which contained stimulation.">
    <g fontFamily="system-ui,sans-serif" fill="#f6faf6">
      <text x="34" y="45" fontSize="21" letterSpacing="1">TWO-INTERVAL TASK</text>
      <text x="606" y="45" fontSize="20" textAnchor="end" fill="#a2dfcf">Example trial</text>
      <path d="M34 69H606 M34 271H606" stroke="#57747a"/>
      {[34,402].map((x,i) => <g key={x}>
        <rect x={x} y="96" width="204" height="144" fill="#1b4049" />
        <text x={x+102} y="133" textAnchor="middle" fontSize="25">Interval {i+1}</text>
      </g>)}
      <text x="320" y="121" fontSize="20" textAnchor="middle" fill="#bdd0d3">Variable</text>
      <text x="320" y="153" fontSize="20" textAnchor="middle" fill="#bdd0d3">delay</text>
      <path d="M34 205H238 M402 205H606" stroke="#c7dadc" strokeWidth="3" />
      <path d="M238 205H402" stroke="#c7dadc" strokeDasharray="5 7" strokeWidth="2"/>
      <path d={`M54 205${"h9v-42h10v42".repeat(8)}h12`} fill="none" stroke="#ffcf88" strokeWidth="4"/>
      <text x="34" y="317" fontSize="24">Which interval contained</text>
      <text x="34" y="346" fontSize="24">the stimulation?</text>
      {[436,530].map((x,i) => <g key={x}>
        <rect x={x} y="295" width="76" height="56" rx="6" stroke="#a2dfcf" fill="none" />
        <text x={x+38} y="332" fontSize="26" textAnchor="middle">{i+1}</text>
      </g>)}
    </g>
  </svg>;
}
