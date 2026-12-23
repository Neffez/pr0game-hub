import { load } from 'cheerio';
import { describe, expect, it } from 'vitest';
import { parseFleetsHtml } from '../src/parsers/fleets.js';

/** One event of the overview's page source. */
const event = (cls: string, sentence: string) =>
  `<li><span class="statictimer"></span> | <span class="fleets" data-fleet-time="600">10m 0s</span><span class="${cls}">${sentence}</span></li>`;
const phases = (...events: string[]) => parseFleetsHtml(load(`<ul id="hidden-div2">${events.join('')}</ul>`))!.fleets.map((f) => [f.owner, f.mission, f.phase]);

describe('fleet phases from the page source', () => {
  it('tells holding from returning, both have the return colour class', () => {
    expect(
      phases(
        event('colorMission5Own', 'Eine deiner Flotten vom Planet Ares [1:2:3] erreicht den Planet Vega [1:2:4]. Mission: Halten'),
        event('colorMissionReturnOwn', 'Eine deiner Flotten vom Planet Ares [1:2:3] sind im Orbit von dem Planet Vega [1:2:4]. Mission: Halten'),
        event('colorMissionReturnOwn', 'Eine deiner Flotten kehrt vom Planet Vega [1:2:4] zurück zum Planet Ares [1:2:3]. Mission: Halten'),
        event('colorMissionReturnForeign', 'Eine friedliche Flotten vom Spieler Bob [PN] vom Planet Vega [1:2:4] ist im Orbit von dem Planet Ares [1:2:3]. Mission: Halten'),
      ),
    ).toEqual([['own', 5, 'out'], ['own', 5, 'hold'], ['own', 5, 'return'], ['foreign', 5, 'hold']]);
  });

  it('does not take a returning fleet for holding because of a planet name', () => {
    expect(phases(event('colorMissionReturnOwn', 'Eine deiner Flotten kehrt vom Planet Orbit [1:2:4] zurück zum Planet Ares [1:2:3]. Mission: Angreifen'))).toEqual([['own', 1, 'return']]);
  });
});
