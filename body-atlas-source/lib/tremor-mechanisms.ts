import type { DeviceAction } from './device-action';

// Keep the learning route independent of the full research catalogue.
export const tremorMechanisms: Record<'activa'|'exablate',DeviceAction> = {
  activa:{kind:'electrode',region:'UBERON:0001897',steps:['Implanted generator supplies pulses','Extension connects to the DBS lead','Electrodes stimulate thalamic VIM'],sourceUrl:'https://www.accessdata.fda.gov/cdrh_docs/pdf/P960009B.pdf',locator:'SSED section 5, printed p. 1 (PDF p. 3)',limit:'Original unilateral tremor indication. Reference thalamus is shown; no VIM-specific coordinate or surgical lead trajectory is assigned.'},
  exablate:{kind:'ultrasound',region:'UBERON:0001897',steps:['External transducer emits ultrasound','Energy is focused at thalamic VIM','Target tissue is thermally ablated'],sourceUrl:'https://www.accessdata.fda.gov/cdrh_docs/pdf15/P150038B.pdf',locator:'SSED printed p. 3, hardware',limit:'Beam lines are explanatory. No acoustic propagation, temperature, dose or treatment planning is simulated.'},
};
