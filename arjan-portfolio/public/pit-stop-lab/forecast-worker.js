import { decisionEvidence, decisionForecast } from "./pit-wall.js";
let archive;
self.onmessage = async ({ data }) => {
  try {
    archive ??= await (
      await fetch("./data/bahrain-2024.json", { cache: "force-cache" })
    ).json();
    const evidence = decisionEvidence(archive, 16, data.lap);
    const result = await decisionForecast(
      evidence,
      { scenario: data.scenario },
      data,
    );
    self.postMessage({ result });
  } catch (e) {
    archive = null;
    self.postMessage({ error: e.message });
  }
};
