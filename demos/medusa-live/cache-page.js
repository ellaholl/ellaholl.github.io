// The editorial page on its own: a simulated store read through a simulated edge cache.
import { createSimStore } from "./sim.js";
import { initCacheView } from "./cache-view.js";
import { initEmbed } from "./embed.js";
import { WORKFLOW } from "./workflow.js";

initCacheView(createSimStore(), WORKFLOW);
initEmbed();
