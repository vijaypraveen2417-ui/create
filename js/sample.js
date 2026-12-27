import { YEAR, daysIn, key } from './dates.js';
import { hash } from './flower.js';
import { MOOD_KEYS } from './store.js';

const LINES = `Mum called just to tell me about the mango tree
The bus was late, so I got to finish my book in the sun
A stranger held the lift and we both laughed about it
Finished the report I had been avoiding for two weeks, and it was not even that bad
Hot tea on the balcony while it rained
My friend remembered the exact cake I like
Slept eight hours
Walked home the long way and found a street I had never seen, full of old painted doors
Dad sent a photo of the garden
Cooked dinner for everyone and nothing burned
A long phone call with my sister about absolutely nothing
The doctor said everything looks fine
Cold water after a run
Someone at work said my notes saved them an hour
First swim of the year
The neighbour's dog waited at the gate for me
Fixed the squeaky door by myself
A quiet morning before anyone else woke up
We played cards until midnight and nobody looked at a phone
Got the window seat and watched the hills go by all the way home
Learned the first half of a song on the guitar
Fresh bread from the corner bakery
My nephew drew me with very large ears and was extremely proud of it
Said no to something I did not want to do
The moon was huge tonight
An old friend wrote after three years, as if no time had passed at all
Clean sheets
Helped a lost tourist and practised my terrible French
Rain on the roof all evening
The team shipped it, and we went out for dosa together afterwards`.split('\n');

export function sampleYear() {
  const out = {};
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= daysIn(YEAR, m); d++) {
      const k = key(YEAR, m, d), h = hash(k);
      // A few missed days, as in a real year. 31 December is left for the visitor to plant.
      if (h % 13 === 0 || (m === 11 && d === 31)) continue;
      out[k] = { text: LINES[(h >>> 4) % LINES.length], kind: h % 5 < 3 ? 'grateful' : 'best', mood: MOOD_KEYS[(h >>> 9) % 6], savedAt: 1 };
    }
  }
  return out;
}
