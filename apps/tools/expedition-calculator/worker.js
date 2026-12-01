/* Expedition calculator worker: battles against pirates and aliens on the Battlerust engine (WebAssembly) and the
   fleet optimizer, off the page's thread. The page terminates it to cancel. */
import init, { wasm_fight_battle_rounds } from '@pr0hub/battle/wasm';
import wasmUrl from '@pr0hub/battle/wasm/battlerust_bg.wasm?url';
import { combatOutcomes, evaluate, expeditionTrip, nightTrip, optimizeFleet } from '@pr0hub/expedition';
import { unitCatalog } from '@pr0hub/core/units';

var ready = init({ module_or_path: wasmUrl });

/* Battles of one fleet against all six encounters. */
function battles(job, units, fleet) {
  return combatOutcomes(wasm_fight_battle_rounds, fleet, job.research, {
    runs: job.runs, rates: job.settings.rates, units: units, bigShields: job.bigShields,
  });
}

self.onmessage = function (e) {
  var job = e.data;
  ready.then(function () {
    var units = unitCatalog(job.units || {});
    var settings = Object.assign({}, job.settings, { units: units });
    var trip = function (fleet) {
      var input = Object.assign({}, job.trip, { units: units });
      return job.night ? nightTrip(fleet, input, job.night) : expeditionTrip(fleet, input);
    };
    if (job.type === 'combat') {
      self.postMessage({ id: job.id, type: 'done', combat: battles(job, units, job.fleet) });
      return;
    }
    var result = optimizeFleet({
      available: job.available,
      goal: job.goal,
      cargo: job.cargo,
      probe: job.probe,
      lead: job.lead,
      fillers: job.fillers,
      rates: job.settings.rates,
      units: units,
      keep: 6,
      evaluate: function (fleet) { return evaluate(fleet, settings, trip(fleet)); },
      refine: function (fleet) { return evaluate(fleet, settings, trip(fleet), battles(job, units, fleet)); },
    });
    // the refined ones lead the list; the rest only carry the fast evaluation
    self.postMessage({ id: job.id, type: 'done', candidates: result.candidates.slice(0, 6), cargoNeeded: result.cargoNeeded });
  }).catch(function (err) {
    self.postMessage({ id: job.id, type: 'error', message: String(err && err.message || err) });
  });
};
