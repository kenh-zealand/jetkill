// sprites.js – pixelfly i 8-bit-stil og forudberegnede rotationer.
//
// Hvert fly tegnes som tekst (ét tegn = én pixel, set fra siden, næsen mod højre).
// Ved opstart drejes hvert fly i 64 vinkler med "nærmeste pixel" (ingen udtværing),
// i tre udgaver: på ret køl, midt i et halvrul (set fra kanten) og på ryggen.

import { PAL } from './palette.js';
import { MODELS } from './models.js';
import { buildMesh, renderModel } from './model3d.js';
export { PAL };

const ART = {
  camel: [
    '..............kkkkkkkkkk..',
    '.............kvvvvvvvvvvk.',
    '..............kkkkkkkkkk..',
    'kk..............k....k..k.',
    'kvk..........kkkk.kkkk.kGk',
    'kvvkkkkkkkkkkvvvvkBkvvvkGk',
    'kvvvvvvvvvvvvvvvvvvvvvvvkk',
    '.kssssssrwbwrssssssssssk.k',
    '..kkkkkkkkkkkkkkkkkkkkkk.G',
    '..............k....k....k.',
    '.............kvvvvvvvvvvk.',
    '..............kkkkkkkkkk..',
    '...............k...k......',
    '..............kHk.kHk.....',
  ],
  spitfire: [
    'kk.............................',
    'kDk............................',
    'kDDk............kkkk...........',
    'kDNDk..........kccCck..........',
    'kDNNDkkkkkkkkkkkcccCCkkkkkkk.k.',
    'kNNNNNNNNNDDNNbwrwbNNNNNNNNNkkG',
    '.kggggggggggggbwrwbgggggggggkoG',
    '..kkggggggkkkkkkkkkkkkkkkkkkk.G',
    '........kkGGGGGGGGGGGGGGk....k.',
    '..........kkkkkkkkkkkkkk.......',
  ],
  f16: [
    '.kk...............................',
    '.kgk..............................',
    '.kggk.............................',
    '.kgggk...............kkkk.........',
    '.kggggk............kkccCCkk.......',
    'kHgggggkkkkkkkkkkkkgggggggggkkk...',
    'kHGggggggggggrwbgggggggggggggggkkk',
    'kHGGgggggggggggggggggggggggggkkk..',
    '.kkGGGGGGGGGGGkkkkkkkkkkkkkkk.....',
    '..kkkkkkkkkkkkGGGGGGGGGGGk........',
    '.............kkkkkkkkkkkk.........',
  ],
  dr1: [
    '...............kkkkkkkkk...',
    '..............kRRRRRRRRRk..',
    '...............kkkkkkkkk...',
    'kk...............k....k..k.',
    'kRk...........kkkkkkkkkkkGk',
    'kRRkkkkkkkkkkkRRRRRRRRRRkGk',
    'kRRRRRRRRRRRRRRRRRRRRRRRRkk',
    '.kRRRRRkwkRRRRRRRRRRRRRRk.k',
    '..kkkkkwkwkkkkkkkkkkkkkkk.G',
    '...............kkkkkkkkk.k.',
    '..............kRRRRRRRRRk..',
    '...............kkkkkkkkk...',
    '................k....k.....',
    '...............kHk..kHk....',
  ],
  spad: [
    '...............kkkkkkkkkkk..',
    '..............ksssssssssssk.',
    '...............kkkkkkkkkkk..',
    'kk...............k......k...',
    'kbk...........kkkkk.kkkkkk.k',
    'kbwkkkkkkkkkkkssssskHksssskGk',
    'kbwrssssssssssssssssssssssskk',
    '.kesssssbwrssssssssssssssskHk',
    '..kkkkkkkkkkkkkkkkkkkkkkkkk.G',
    '...............k......k...k.',
    '..............ksssssssssk...',
    '...............kkkkkkkkk....',
    '................k....k......',
    '...............kHk..kHk.....',
  ],
  dvii: [
    '..............kkkkkkkkkkk..',
    '.............kvqvqvqvqvqvk.',
    '..............kkkkkkkkkkk..',
    'kk...............k.....k...',
    'kwk...........kkkk.kkkkkk.k',
    'kkwkkkkkkkkkkkvvvvkHkvvvvkGk',
    'kwwqvvvvvvvvvvvvvvvvvvvvvvkk',
    '.kqqqqqqwkwqqqqqqqqqqqqqqkHk',
    '..kkkkkkkkkkkkkkkkkkkkkkkk.G',
    '...............k.....k...k.',
    '..............kvqvqvqvqvk..',
    '...............kkkkkkkkk...',
    '................k....k.....',
    '...............kHk..kHk....',
  ],
  i16: [
    'kk.......................',
    'kqk......................',
    'kqqk...........kkk.......',
    'kqqqk.........kccCk......',
    'kqqqqkkkkkkkkkkccCkkkkkkk.k',
    'kqqqqqqqqRqqqqqqqqqqqqqqHkGk',
    '.kCCCCCCRRRCCCCCCCCCCCCCHkkk',
    '..kkCCCCCRCkkkkkkkkkkkkkHk.G',
    '.......kkqqqqqqqqqqqk....k..',
    '.........kkkkkkkkkkkk.......',
    '...........k....k...........',
    '..........kHk..kHk..........',
  ],
  bf109: [
    'kk...............................',
    'kgk..............................',
    'kggk...............kkkk..........',
    'kgGgk.............kcccCk.........',
    'kggggkkkkkkkkkkkkkkcccCCkkkkkkk..',
    'kGGggggggggggwkwgggggggggggggYYkk.G',
    '.kuuuuuuuuuuuwkwuuuuuuuuuuuuuuYkoG',
    '..kkuuuuuuukkkkkkkkkkkkkkkkkkkkk.G',
    '..........kkGGGGGGGGGGGGGk.....k..',
    '............kkkkkkkkkkkkk.........',
  ],
  fw190: [
    'kk............................',
    'kGk...........................',
    'kGGk.............kkkk.........',
    'kGgGk...........kcccCk........',
    'kggggkkkkkkkkkkkkcccCCkkkkkkkk.',
    'kGGgggggggggwkwggggggggggggHHHkkG',
    '.kuuuuuuuuuuwkwuuuuuuuuuuuuHHHkoG',
    '..kkuuuuuukkkkkkkkkkkkkkkkkkkkk.G',
    '.........kkGGGGGGGGGGGGGk....k...',
    '...........kkkkkkkkkkkkk.........',
  ],
  p51: [
    'kk...............................',
    'kuk..............................',
    'kuuk...............kkkk..........',
    'kuUuk.............kccccCk........',
    'kuuuukkkkkkkkkkkkkkcccCCkkkkkkkk..',
    'kUUuuuuuuubwbuuuuuuuuuuuuuuuuuYYkkG',
    '.kuuuuuuuuuwuuuuuuuuuuuuuuuuuuuYkoG',
    '..kkuuuuukkkkkkkuuuuukkkkkkkkkkk.G',
    '.........kkUUUUkkUUUkUUUUUk....k..',
    '...........kkkkk..kkk.kkkkk.......',
  ],
  p47: [
    'kk.................................',
    'kgk................................',
    'kggk................kkkk...........',
    'kgGgk..............kccccCk.........',
    'kggggkkkkkkkkkkkkkkkcccCCkkkkkkkkk.',
    'kGGgggggggbwbggggggggggggggggggYYkkG',
    '.kgggggggggwggggggggggggggggggggYkoG',
    '..kkgggggkkkkkkkgggggkkkkkkkkkkkkk.G',
    '.........kkGGGGkkGGGkGGGGGGk...k...',
    '...........kkkkk..kkk.kkkkkk.......',
  ],
  zero: [
    'kk.............................',
    'kpk............................',
    'kppk.............kkkkk.........',
    'kpppk...........kcccCCk........',
    'kppppkkkkkkkkkkkkcccCCCkkkkkkk.',
    'kpppppppppRRRpppppppppppppppHHkkG',
    '.kppppppppRRRppppppppppppppppHHkoG',
    '..kkpppppkkkkkkkkkkkkkkkkkkkkkk.G',
    '.........kkppppppppppppk.....k...',
    '...........kkkkkkkkkkkk..........',
  ],
  yak3: [
    'kk.............................',
    'kgk............................',
    'kRgk..............kkkk.........',
    'kgggk............kcccCk........',
    'kggggkkkkkkkkkkkkkcccCCkkkkkkk.',
    'kGGgggggggggRgggggggggggggggggkkG',
    '.kuuuuuuuuuRRRuuuuuuuuuuuuuuuuRkoG',
    '..kkuuuuuuuuRkkkkkkkkkkkkkkkkkk.G',
    '..........kkGGGGGGGGGGGGk.....k..',
    '............kkkkkkkkkkkk.........',
  ],
  me262: [
    'kk...................................',
    'kvk..................................',
    'kvvk...................kkkk..........',
    'kvVvk.................kccCCk.........',
    'kvvvvkkkkkkkkkkkkkkkkkkcccCCkkkkkk...',
    'kVVvvvvvvvvvvwkwvvvvvvvvvvvvvvvvvvvkk',
    '.kuuuuuuuuuuuwkwuuuuuuuuuuuuuuuuuuuuk',
    '..kkuuuuuuuuukkkkkkkkkkkkkkkkkkkkkkk.',
    '.........kkkGGGGGGGkHHHHHHHHkGGGk....',
    '...........kkkkkkkkkHHHHHHHHHkk......',
    '....................kkkkkkkkk........',
  ],
  meteor: [
    '.kk.................................',
    '.kgk................................',
    'kkggk..................kkkk.........',
    'kgggggk...............kccCCk........',
    '.kkggggkkkkkkkkkkkkkkkkcccCCkkkkkk..',
    '..kgggggggbwrgggggggggggggggggggggkk',
    '..kGGGGGGGGwGGGGGGGgggggggggggggggggk',
    '...kkGGGGGGGGkkkkkkkkkkkkkkkkkkkkkk.',
    '...........kkHHHHHHHHHkGGGk.........',
    '.............kHHHHHHHHHkk...........',
    '..............kkkkkkkkk.............',
  ],
  f86: [
    'kk..................................',
    'kuk.................................',
    'kuuk................................',
    'kuuuk.................kkkk..........',
    '.kuuuk...............kcccCk.........',
    '.kuuuukkkkkkkkkkkkkkkkcccCCkkkkkkk..',
    'kUUuuuuuuuuuuuuuuuuYYYYuuuuuuuuuuukk',
    '.kuuuuuuuuuuubwbuuuuuuuuuuuuuuuuuukH',
    '..kkUUUUUUUUUUUkkkkkkkkkkkkkkkkkkkkk',
    '.............kkUUUUUUUUUUUk.........',
    '...............kkkkkkkkkkk..........',
  ],
  mig15: [
    'kk.................................',
    'kuk................................',
    'kuuk...............................',
    'kuuuk................kkkk..........',
    '.kuuukk.............kcccCk.........',
    '.kuuuuukkkkkkkkkkkkkkcccCCkkkkkkk..',
    'kUUuuuuuuuuuuuuuuuuuuuuuuuuuuuuuukk',
    '.kuuuuuuuuuuuRuuuuuuuuuuuuuuuuuuukH',
    '..kkUUUUUUUURRRkkkkkkkkkkkkkkkkkkkk',
    '............kkUUUUUUUUUUUk.........',
    '..............kkkkkkkkkkk..........',
  ],
  draken: [
    '.kk...................................',
    '.kVk..................................',
    '.kVVk.................................',
    '.kVvVk.................kkkk...........',
    '.kVvvVk...............kcccCk..........',
    'kHVvvvvkkkkkkkkkkkkkkkkcccCCkkkkkkk...',
    'kHVvvvvvvvvvvvbybvvvvvvvvvvvvvvvvvvkkk',
    'kHVVvvvvvvvvvvvvvvvvvvvvvvvvvvvvvkk...',
    '.kkVVVVVVVVVVVVVVVVVVVVVVVkkkkkkk.....',
    '..kkVVVVVVVVVVVVVVVVVkkkkk............',
    '....kkkkkkkkkkkkkkkkk.................',
  ],
  mig21: [
    '.kk....................................',
    '.kuk...................................',
    '.kuuk..................................',
    '.kuuuk..................kkk............',
    '.kuuuuk................kccCk...........',
    'kHuuuuukkkkkkkkkkkkkkkkkccCkkkkkkkkk...',
    'kHUuuuuuuuuuuuRuuuuuuuuuuuuuuuuuuuuukkk',
    'kHUUuuuuuuuuuRRRuuuuuuuuuuuuuuuuuuuukHk',
    '.kkUUUUUUUUUUURUUUUUUUUUkkkkkkkkkkkkk..',
    '...kkkUUUUUUUUUUUUUUUkkk...............',
    '......kkkkkkkkkkkkkkk..................',
  ],
  mirage: [
    '.kk....................................',
    '.kgk...................................',
    '.kggk..................................',
    '.kgggk...................kkkk..........',
    '.kggggk.................kcccCk.........',
    'kHgggggkkkkkkkkkkkkkkkkkkcccCCkkkkkk...',
    'kHGggggggggggbwrggggggggggggggggggggkkk',
    'kHGGgggggggggggggggggggggggggggggkkk...',
    '.kkGGGGGGGGGGGGGGGGGGGGGGkkkkkkkkk.....',
    '...kkGGGGGGGGGGGGGGGGGkkk..............',
    '.....kkkkkkkkkkkkkkkkk.................',
  ],
  f4: [
    '.kk....................................',
    '.kzk...................................',
    '.kzzk..................................',
    '.kzzzk...............kkkkkkkk..........',
    '.kzzzzk.............kccCkccCCk.........',
    'kHzzzzzkkkkkkkkkkkkkzzzzzzzzzzzkkkk....',
    'kHGzzzzzzzzzzzzzzzzzzzzbwrzzzzzzzzzzkk.',
    'kHGGzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzkk.',
    'kkkGGGGGGGGGGGGGGGGGGGGGkHHHHHkGGGGkkk..',
    'kGGkkkkkGGGGGGGGGGGGGGGkkkk.kkkkk.......',
    '.kkk...kkkkkkkkkkkkkkkk.................',
  ],
  mig29: [
    '..kk..................................',
    '.kzkk.................................',
    '.kzzzk................................',
    'kkzzzzk...............kkkkk...........',
    'kGkzzzzk.............kcccCCk..........',
    'kGzzzzzzkkkkkkkkkkkkkkzzzzzzzkkkk.....',
    'kHgggggggggggggRggggggggggggggggggkkk.',
    'kHGgggggggggggggggggggggggggggggggggkkk',
    '.kkGGGGGGGGGGGGkkkkkkkkkkkkkkkkkkkkk...',
    '..kkkkkkkGGGGGGGGGGGGGGGGGk...........',
    '........kkkkkkkkkkkkkkkkkk............',
  ],
  f15: [
    '..kk..................................',
    '.kgkk.................................',
    '.kgggk................................',
    'kkggggk...............kkkkkk..........',
    'kgkggggk.............kccccCCk.........',
    'kgggggggkkkkkkkkkkkkkgggggggggkkkk....',
    'kHggggggggggggggbwrgggggggggggggggkkk.',
    'kHGgggggggggggggggggggggggggggggggggkkk',
    '.kkGGGGGGGGGGGGkkkkkkkkkkkkkkkkkkkkk...',
    '..kkkkkkGGGGGGGGGGGGGGGGGGGk..........',
    '........kkkkkkkkkkkkkkkkkkk...........',
  ],
  su27: [
    '...kk...................................',
    '..kCkk..................................',
    '..kCCCk.................................',
    '.kkCCCCk................kkkkk...........',
    '.kCkCCCCk..............kcccCCk..........',
    '.kCCCCCCCkkkkkkkkkkkkkkCCCCCCCkkkk......',
    'kkgggggggggggggggRgggggggggggggggggkkk..',
    'kHHgggggggggggggggggggggggggggggggggggkk',
    '.kkGGGGGGGGGGGGGGkkkkkkkkkkkkkkkkkkkkk..',
    '...kkkkkkkGGGGGGGGGGGGGGGGGGGk..........',
    '.........kkkkkkkkkkkkkkkkkkkk...........',
  ],
  f35: [
    '..kk...............................',
    '.kZZk..............................',
    '.kZZZk.............................',
    'kkZZZZk.............kkkkkk.........',
    'kZkZZZZk...........kYYYYyyk........',
    'kZZZZZZZkkkkkkkkkkkkZZZZZZZZkkkk...',
    'kHzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzkk.',
    'kHZzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzk',
    '.kkZZZZZZZZZZZZZZZZZkkkkkkkkkkkkkk.',
    '..kkkkkkZZZZZZZZZZZZZZZk...........',
    '........kkkkkkkkkkkkkkk............',
  ],
  f22: [
    '..kk..................................',
    '.kZZk.................................',
    '.kZZZk................................',
    'kkZZZZk................kkkkkk.........',
    'kZkZZZZk..............kYYYYyyk........',
    'kZZZZZZZkkkkkkkkkkkkkkkZZZZZZZZkkkk...',
    'kHzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzkkk',
    'kHZzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzkk..',
    '.kkZZZZZZZZZZZZZZZZZZZZZZZZZZZZkkk....',
    '..kkkkkZZZZZZZZZZZZZZZZZZZkkkk........',
    '.......kkkkkkkkkkkkkkkkkkk............',
  ],
  me110: [
    '.kk..................................',
    'kgGk.................................',
    'kgGk.............kkkkkkkkkk..........',
    'kgGk............kccCcccCcccCk........',
    'kgGkkkkkkkkkkkkkgggggggggggggkkkk....',
    'kHggggggggggggggggggggggggggggggggkk.',
    'kHGgggggggkwkgggggggggggggggggggggggk',
    '.kkuuuuuuukkkuuuuuuuuuuuuuuuuuuuuukk.',
    '...kkkkkkkkkkkkkkkkkHHHHHHHHkkkkkk...',
    '...................kGGGGGGGGGkkk.....',
    '....................kkkkkkkkkk.......',
  ],
  he111: [
    '..kk..............................................',
    '..kqk.............................................',
    '..kqqk............................................',
    '..kqqqk...........kkkk............................',
    '..kqqqqk.........kcccck...........................',
    '.kkqqqqqkkkkkkkkkkqqqqqkkkkkkkkkkkkkkkkkkkkkk.....',
    'kHqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkcck',
    'kHGqqqqqqqqqqkwkqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqccck',
    '.kkCCCCCCCCCCkkkCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCccck',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkHHHHHHHHHHHkkkkkkkkkk.',
    '................kcck.......kGGGGGGGGGGGkGk.........',
    '.................kk.........kkkkkkkkkkk.k.........',
  ],
  b17: [
    '..kk....................................................',
    '..kuk...................................................',
    '..kuuk..................................................',
    '..kuuuk.................................................',
    '..kuuuuk............................kkkk................',
    '..kuuuuuk..........................kcccck.....kkkk......',
    '.kkuuuuuukkkkkkkkkkkkkkkkkkkkkkkkkkkuuuuukkkkkkccCkk....',
    'kcHuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuukk.',
    'kcHUuuuuuuuuuuuukwkuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuck',
    '.kkUUUUUUUUUUUUUkkkUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUcck',
    '...kkkkkkkkkkkkkkkkkkkkkkkkHHHHHHHHHHHHHHHHkkkkkkkkkkkk.',
    '......................kcck.kGGGGGGGGGGGGGGkGk...........',
    '.......................kk...kkkkkkkkkkkkkk..k...........',
  ],
  f111: [
    '.kk..........................................',
    '.kgk.........................................',
    '.kggk........................................',
    '.kgggk.......................................',
    '.kggggk...........................kkkkk......',
    'kHgggggkkkkkkkkkkkkkkkkkkkkkkkkkkkcccCCkk....',
    'kHGgggggggggggggggggbwrgggggggggggggggggggkk.',
    'kHGGggggggggggggggggggggggggggggggggggggggggk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGkkk.',
    '..kkkkkkGGGGGGGGGGGGGGGGGGGGkkkkkkkkkkkkkk...',
    '........kkkkkkkkkkkkkkkkkkkk.................',
  ],
  a10: [
    '.kk.....................................',
    '.kgk....................................',
    'kkggk...kkkkkk..........................',
    'kgkggk.kggggggk..........kkkkk..........',
    'kgggggkkGGGGGGGk........kcccCCk.........',
    'kHggggggkkkkkkkkkkkkkkkkggggggggkkkk....',
    'kHGgggggggggggggggggggggggggggggggggkkkk',
    'kHGggggggggggggggggggggggggggggggggggkGk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGkkkk.',
    '..kkkkkkkkGGGGGGGGGGGGGGGGkkkkkkkk......',
    '..........kkkkkkkkkkkkkkkk..............',
  ],
  il2: [
    '.kk..............................',
    '.kvk.............................',
    '.kvvk...........kkkkkkkk.........',
    '.kvvvk.........kcccCccCCk........',
    'kkvvvvkkkkkkkkkvvvvvvvvvvvkkkkk..',
    'kHvvvvvvvvvvvvvvvvvvvvvvvvvvvvvkkG',
    'kHVvvvvvvvvRvvvvvvvvvvvvvvvvvvvkoG',
    '.kkVVVVVVVVVVVVVVVVVVVVVVVVVVVkkkG',
    '...kkkkkkkkkkkkVVVkkVVVkkkkkkkk..',
    '...............kk...kk...........',
  ],
  mig23: [
    '.kk.......................................',
    '.kuk......................................',
    '.kuuk.....................................',
    '.kuuuk.....................kkkk...........',
    '.kuuuuk...................kcccCk..........',
    'kHuuuuukkkkkkkkkkkkkkkkkkkuuuuukkkkkk.....',
    'kHUuuuuuuuuuuuuuRuuuuuuuuuuuuuuuuuuuuukk..',
    'kHUUuuuuuuuuuuuRRRuuuuuuuuuuuuuuuuuuuuuukk',
    '.kkUUUUUUUUUUUUURUUUUUUUUUUUUUUUUUkkkkkkk.',
    '...kkkkkkUUUUUUUUUUUUUUUUUkkkkkkk.........',
    '.........kkkkkkkkkkkkkkkkk................',
  ],
  mig25: [
    '.kk...............................................',
    '.kgk..............................................',
    '.kggk.............................................',
    'kkgggk.................................kkkk.......',
    'kgkgggk...............................kcccCk......',
    'kgggggkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkgggggkkkk...',
    'kHgggggggggggggggggggRgggggggggggggggggggggggggkk.',
    'kHGggggggggggggggggggggggggggggggggggggggggggggggk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGkkkk.',
    '..kkkkkkkGGGGGGGGGGGGGGGGGGGGGGGGkkkkkkkkkkkk.....',
    '.........kkkkkkkkkkkkkkkkkkkkkkkk.................',
  ],
  harrier: [
    '.kk...........................',
    '.kgk..........................',
    '.kggk.............kkkk........',
    'kkgggk...........kcccCk.......',
    'kgggggkkkkkkkkkkkgggggggkkk...',
    'kHgggggggggggggggggggggggggkk.',
    'kHGggggggGGGGGggggggggggggggkk',
    '.kkGGGGGGkHHHkGGGGGGGGGGGkkkk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkk....',
  ],
  tornado: [
    '.kk.........................................',
    '.kgk........................................',
    '.kggk.......................................',
    '.kgggk......................................',
    '.kggggk......................kkkkk..........',
    'kHgggggkkkkkkkkkkkkkkkkkkkkkkcccCCkkkk......',
    'kHGggggggggggggggbwrggggggggggggggggggggkk..',
    'kHGGgggggggggggggggggggggggggggggggggggggggk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGkkkkk.',
    '..kkkkkkGGGGGGGGGGGGGGGGGGGkkkkkkkkkk.......',
    '........kkkkkkkkkkkkkkkkkkk.................',
  ],
  su25: [
    '.kk.....................................',
    '.kuk....................................',
    '.kuuk...................................',
    'kkuuuk..................kkkk............',
    'kuuuuuk................kcccCk...........',
    'kHuuuuukkkkkkkkkkkkkkkkkuuuuukkkkkk.....',
    'kHUuuuuuuuuuuuuRuuuuuuuuuuuuuuuuuuuukkk.',
    'kHUUuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuukk',
    '.kkUUUUUUkkkkUUUUUUUUUkkkkUUUUUUUUkkkkk.',
    '...kkkkkkUUUkkkkkkkkkkUUUkkkkkkkkk......',
    '........kkkkk........kkkkk..............',
  ],
  hs129: [
    '.kk....................................',
    '.kgk...................................',
    '.kggk..............kkkkkk..............',
    '.kgggk............kccCCCCk.............',
    'kkggggkkkkkkkkkkkkggggggggkkkkkkk......',
    'kHgggggggggggggggggggggggggggggggkkk...',
    'kHGggggggggggkGGGkgggggggggggggggggkk..',
    '.kkGGGGGGGGGGkoookGGGGGGGGGGGGGGGGGkkkk',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkHHHH',
    '...........................kkkk........',
  ],
  fa18: [
    '.kk......................................',
    '.kgk.....................................',
    '.kggk....................................',
    'kkgggk..................kkkkk............',
    'kgkgggk................kcccCCk...........',
    'kggggggkkkkkkkkkkkkkkkkkgggggggkkkk......',
    'kHgggggggggggggbwrgggggggggggggggggkkk...',
    'kHGgggggggggggggggggggggggggggggggggggkk.',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGGkkkkkkkkk...',
    '..kkkkkkGGGGGGGGGGGGGGGGGkkk.............',
    '........kkkkkkkkkkkkkkkkk................',
  ],
  f14: [
    '..kk......................................',
    '.kgkk.....................................',
    '.kgggk....................................',
    'kkggggk..................kkkkkk...........',
    'kgkggggk................kccccCCk..........',
    'kgggggggkkkkkkkkkkkkkkkkgggggggggkkkk.....',
    'kHggggggggggggggggbwrgggggggggggggggggkkk.',
    'kHGgggggggggggggggggggggggggggggggggggggkk',
    '.kkGGGGGGGGGGGkkkkkkkkkGGGGkkkkkkkkkkkkk..',
    '..kkkkkkGGGGGGGGGGGGGGGGGGGGGk............',
    '........kkkkkkkkkkkkkkkkkkkkkk............',
  ],
  typhoon: [
    '..kk...................................',
    '.kgkk..................................',
    '.kggk..................................',
    'kkgggk...................kkkkk.........',
    'kgkgggk.................kcccCCk........',
    'kggggggkkkkkkkkkkkkkkkkkgggggggkkkk....',
    'kHggggggggggggggbwrggggggggggggggkkGGkk',
    'kHGgggggggggggggggggggggggggggggggggggk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGkkkkkkkkkk..',
    '..kkkkGGGGGGGGGGGGGGGGGGGkk............',
    '......kkkkkkkkkkkkkkkkkkk..............',
  ],
  su57: [
    '...kk.....................................',
    '..kZZk....................................',
    '..kZZZk...................................',
    '.kkZZZZk...................kkkkk..........',
    '.kZkZZZZk.................kYYYyyk.........',
    '.kZZZZZZZkkkkkkkkkkkkkkkkkZZZZZZZkkkk.....',
    'kkzzzzzzzzzzzzzzzzRzzzzzzzzzzzzzzzzzzkkk..',
    'kHHzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzkk',
    '.kkZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZkkkkkkk..',
    '...kkkkkkkZZZZZZZZZZZZZZZZZZZZkk..........',
    '.........kkkkkkkkkkkkkkkkkkkkk............',
  ],
  rafale: [
    '..kk...................................',
    '.kzzk..................................',
    '.kzzzk.................................',
    'kkzzzzk.................kkkkk..........',
    'kzkzzzzk...............kcccCCk.........',
    'kzzzzzzzkkkkkkkkkkkkkkkzzzzzzzkkkk.....',
    'kHgggggggggggggggggggggggggggggggggkkk.',
    'kHGggggggggggggbwrggggggggggggkkggggggkk',
    '.kkGGGGGGGGGGGGGGGGGGGGGGGGGkGGkkkkkk..',
    '..kkkkkkGGGGGGGGGGGGGGGGkkkkkkk........',
    '........kkkkkkkkkkkkkkkk...............',
  ],
  ju87: [
    '.kk.............................',
    '.kqk............................',
    '.kqqk..........kkkkkkkkk........',
    '.kqqqk........kcccCcccCCk.......',
    'kkqqqqkkkkkkkkkqqqqqqqqqqqkkkk..',
    'kHqqqqqqqqqqqqqqqqqqqqqqqqqqqqkkG',
    'kHGqqqqqqqqkwkqqqqqqqqqqqqqHHHHkG',
    '.kkCCCCCCCCkkkCCCCCCCCCCCCCCHHkkG',
    '...kkkkkkkkkkkkkkkkCCkkkkkkkkkk..',
    '...............kkGGGkk..........',
    '..............kGGGGGGk..........',
    '...............kkkkkk...........',
  ],
  me163: [
    '..kk.....................',
    '..kvk....................',
    '..kvvk..........kkkk.....',
    '..kvvvk........kcccCk....',
    '.kkvvvvkkkkkkkkkvvvvvkk..',
    'kHvvvvvvvvvvvvvvvvvvvvvkk',
    'kHGvvvvvvwkwvvvvvvvvvvvvk',
    '.kkuuuuuuuuuuuuuuuuuuukk.',
    '...kkkkkkkkkkkkkkkkkkk...',
  ],
  a6: [
    '.kk.................................',
    '.kgk................................',
    '.kggk...............................',
    '.kgggk...............kkkkkk.........',
    '.kggggk.............kcccccCk........',
    'kHggggggkkkkkkkkkkkkggggggggkkkk....',
    'kHGggggggggggggbwrgggggggggggggggkk.',
    'kHGggggggggggggggggggggggggggggggggk',
    '.kkwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwkk',
    '..kkkkkkkwwwwwwwwwwwwwwkkkkkkkkkkk..',
    '........kkkkkkkkkkkkkkk.............',
  ],
  f117: [
    '.kk..................................',
    '.kZk.................................',
    '.kZZk................................',
    '.kZZZk...............................',
    '.kZZZZk..........kkkkk...............',
    'kZZZZZZkkkkkkkkkkHHYYkkkkk...........',
    'kHZZZZZZZZZZZZZZZZZZZZZZZZZkkkk......',
    'kHHZZZZZZZZZZZZZZZZZZZZZZZZZZZZkkkk..',
    '.kkHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHkkk',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
  ],
  // ---------- helikoptre ("~" = andet rotorbillede, skifter for at få rotoren til at snurre) ----------
  uh1: [
    '.......gggggggggggggggggggggggggggg.',
    '....................kk..............',
    '..................kkkkkk............',
    'G................kvvvvvvkkkk........',
    'Gk...............kvvvvvvvvvvkk......',
    'kvk..............kvvvvvvvvcccvk.....',
    'kvvkkkkkkkkkkkkkkvvVVvvvvccccvk.....',
    'kVvvvvvvvvvvvvvvvvvVHVvvvvvvvvvk....',
    '.kkkkkkkkkkkkkkkkvvVVvvvvvvvvvvk....',
    '.................kvvvvvvvvvvvvk.....',
    '.................kkkkkkkkkkkkk......',
    '..................k........k........',
    '...............kkkkkkkkkkkkkkk......',
  ],
  'uh1~': [
    '.......G......ggggggggggggg.......G.',
    '....................kk..............',
    '..................kkkkkk............',
    'G................kvvvvvvkkkk........',
    'Gk...............kvvvvvvvvvvkk......',
    'kvk..............kvvvvvvvvcccvk.....',
    'kvvkkkkkkkkkkkkkkvvVVvvvvccccvk.....',
    'kVvvvvvvvvvvvvvvvvvVHVvvvvvvvvvk....',
    '.kkkkkkkkkkkkkkkkvvVVvvvvvvvvvvk....',
    '.................kvvvvvvvvvvvvk.....',
    '.................kkkkkkkkkkkkk......',
    '..................k........k........',
    '...............kkkkkkkkkkkkkkk......',
  ],
  ah1: [
    '.....ggggggggggggggggggggggggggg..',
    '..................kk..............',
    'G...............kkkkkk............',
    'Gk.............kqqqqqcckk..........',
    'kqk...........kqqqqqcccck.........',
    'kqqkkkkkkkkkkkqqqqqqqqqqqqkk......',
    'kqqqqqqqqqqqqqqqqqqqqqqqqqqqqkk...',
    '.kkkkkkkkkkkkkqqqqqqqqqqqqqqqqkk..',
    '.............kkkkqqqqqqqqqqkk.kHHk',
    '..............kk.k.......k...kk...',
    '............kkkkkkkkkkkkkkkk......',
  ],
  'ah1~': [
    '.....G.......ggggggggggg.......G..',
    '..................kk..............',
    'G...............kkkkkk............',
    'Gk.............kqqqqqcckk..........',
    'kqk...........kqqqqqcccck.........',
    'kqqkkkkkkkkkkkqqqqqqqqqqqqkk......',
    'kqqqqqqqqqqqqqqqqqqqqqqqqqqqqkk...',
    '.kkkkkkkkkkkkkqqqqqqqqqqqqqqqqkk..',
    '.............kkkkqqqqqqqqqqkk.kHHk',
    '..............kk.k.......k...kk...',
    '............kkkkkkkkkkkkkkkk......',
  ],
  mi24: [
    '........gggggggggggggggggggggggggggggggg..',
    '.........................kk...............',
    'G......................kkkkkkkk...........',
    'Gk....................kvvvvvvvvkkkk.......',
    'kvk..................kvveevvvvvvvckk......',
    'kvvkkkkkkkkkkkkkkkkkkkvvvvvvvvvvvvccck....',
    'kvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvcck...',
    '.kkkkkkkkkkkkkkkkkkkkvveeeeeevvvvvvvvvvkk.',
    '.....................kkkkkkkkkkeeeeeekkkHk',
    '....................kGGGGGGGGk..kkkkkk.k..',
    '.......................k..........k.......',
    '......................kk.........kk.......',
  ],
  'mi24~': [
    '........G.......ggggggggggggggg........G..',
    '.........................kk...............',
    'G......................kkkkkkkk...........',
    'Gk....................kvvvvvvvvkkkk.......',
    'kvk..................kvveevvvvvvvckk......',
    'kvvkkkkkkkkkkkkkkkkkkkvvvvvvvvvvvvccck....',
    'kvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvcck...',
    '.kkkkkkkkkkkkkkkkkkkkvveeeeeevvvvvvvvvvkk.',
    '.....................kkkkkkkkkkeeeeeekkkHk',
    '....................kGGGGGGGGk..kkkkkk.k..',
    '.......................k..........k.......',
    '......................kk.........kk.......',
  ],
  ah64: [
    '....gggggggggggggggggggggggggggggg...',
    '....................kk...............',
    'G.................kkkkkk.............',
    'Gk...............kVVVVVVkkkk.........',
    'kVk..............kVVVVccVccck........',
    'kVVkkkkkkkkkkkkkkVVVVVVVVVVVVkk......',
    'kVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVk....',
    '.kkkkkkkkkkkkkkkVVVVVVVVVVVVVVVVkk...',
    '...............kGGGGGGkVVVVVVVVkkHHk.',
    '................kkkkkk..kkkkkkk.kk...',
    '..................k..........k.......',
    '.................kk.........kk.......',
  ],
  'ah64~': [
    '....G.......ggggggggggggg........G...',
    '....................kk...............',
    'G.................kkkkkk.............',
    'Gk...............kVVVVVVkkkk.........',
    'kVk..............kVVVVccVccck........',
    'kVVkkkkkkkkkkkkkkVVVVVVVVVVVVkk......',
    'kVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVk....',
    '.kkkkkkkkkkkkkkkVVVVVVVVVVVVVVVVkk...',
    '...............kGGGGGGkVVVVVVVVkkHHk.',
    '................kkkkkk..kkkkkkk.kk...',
    '..................k..........k.......',
    '.................kk.........kk.......',
  ],
  ka52: [
    '.....ggggggggggggggggggggggggggggg...',
    '...................kk................',
    '.....ggggggggggggggggggggggggggggg...',
    '...................kk................',
    '..k.k...........kkkkkkkk.............',
    '.kZkZk.........kzzzzzzzzkk...........',
    '.kZZZZkkkkkkkkkzzzzzzzcccckk.........',
    '.kZZZZZzzzzzzzzzzzzzzzccccczkk.......',
    '..kkkkkzzzzzzzzzzzzzzzzzzzzzzzkk.....',
    '.......kkkkkkkkkkzzzzzzzzzzzzzzzk....',
    '.............kGGGGGGkkkkkkkkkkkkHk...',
    '...............kkkkk...k......k......',
  ],
  'ka52~': [
    '.....G.......ggggggggggggg.......G...',
    '...................kk................',
    '.....G.......ggggggggggggg.......G...',
    '...................kk................',
    '..k.k...........kkkkkkkk.............',
    '.kZkZk.........kzzzzzzzzkk...........',
    '.kZZZZkkkkkkkkkzzzzzzzcccckk.........',
    '.kZZZZZzzzzzzzzzzzzzzzccccczkk.......',
    '..kkkkkzzzzzzzzzzzzzzzzzzzzzzzkk.....',
    '.......kkkkkkkkkkzzzzzzzzzzzzzzzk....',
    '.............kGGGGGGkkkkkkkkkkkkHk...',
    '...............kkkkk...k......k......',
  ],
};

// set forfra (bruges midt i et fladt sving, hvor flyet peger ind i skærmen)
ART.f15e = ART.f15;

const FRONT = {
  camel: [
    'kkkkkkkkkkkkkkkkkkkkkkk',
    'kvvvvvvvvvvvvvvvvvvvvvk',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    '..k.......kGk.......k..',
    '..k......kkGkk......k..',
    '..k.....kvvBvvk.....k..',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    'kvvvvvvvvvvvvvvvvvvvvvk',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    '..........k.k..........',
    '.........kH.Hk.........',
  ],
  spitfire: [
    '..........kk..........',
    '.........kDk..........',
    '........kccck.........',
    'kk.....kNNNNNk......kk',
    'kNkkkkkkNgogNkkkkkkkNk',
    '.kNNNNNNNgGgNNNNNNNNk.',
    '..kkkkkkkkGkkkkkkkkk..',
    '..........k...........',
  ],
  f16: [
    '..........k..........',
    '..........k..........',
    '.........kgk.........',
    '........kccck........',
    'kkkk...kgggggk...kkkk',
    'kggkkkkkgGkGgkkkkkggk',
    '..kkkkkkgkkkgkkkkkk..',
    '........kHkHk........',
  ],
};

// forfra for de øvrige fly: skabeloner, hvor M = flyets farve, L = undersiden og D = mørk
const FRONT_T = {
  bi: [
    'kkkkkkkkkkkkkkkkkkkkkkk',
    'kMMMMMMMMMMMMMMMMMMMMMk',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    '..k.......kGk.......k..',
    '..k......kkGkk......k..',
    '..k.....kMMHMMk.....k..',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    'kLLLLLLLLLLLLLLLLLLLLLk',
    'kkkkkkkkkkkkkkkkkkkkkkk',
    '..........k.k..........',
    '.........kH.Hk.........',
  ],
  tri: [
    'kkkkkkkkkkkkkkkkkkkkk',
    'kMMMMMMMMMMMMMMMMMMMk',
    'kkkkkkkkkkkkkkkkkkkkk',
    '..k......kGk......k..',
    'kkkkkkkkkkkkkkkkkkkkk',
    'kMMMMMMMMHMMMMMMMMMMk',
    'kkkkkkkkkkkkkkkkkkkkk',
    '..k.....kMMMk.....k..',
    'kkkkkkkkkkkkkkkkkkkkk',
    'kMMMMMMMMMMMMMMMMMMMk',
    'kkkkkkkkkkkkkkkkkkkkk',
    '.........k.k.........',
    '........kH.Hk........',
  ],
  prop: [
    '..........kk..........',
    '.........kMk..........',
    '........kccck.........',
    'kk.....kMMMMMk......kk',
    'kMkkkkkkMHoHMkkkkkkkMk',
    '.kMMMMMMMLGLMMMMMMMMk.',
    '..kkkkkkkkGkkkkkkkkk..',
    '.........k.k..........',
  ],
  jet: [
    '..........k..........',
    '..........k..........',
    '.........kMk.........',
    '........kccck........',
    'kkkk...kMMMMMk...kkkk',
    'kMMkkkkkMDkDMkkkkkMMk',
    '..kkkkkkLkkkLkkkkkk..',
    '........kHkHk........',
  ],
  heli: [
    'ggggggggggggggggggggg',
    '..........k..........',
    '........kkkkk........',
    '.......kMMMMMk.......',
    '......kMcccccMk......',
    '......kMMMMMMMk......',
    '..kkkkkMMLMMMkkkkk...',
    '.......kkMMMkk.......',
    '........k...k........',
    '......kkk...kkk......',
  ],
  twin: [
    '....kk.......kk....',
    '....kMk.....kMk....',
    '.....kMkkkkkMk.....',
    '......kMcccMk......',
    'kkkkkkkMMMMMkkkkkkk',
    'kMMMMMMDMDMDMMMMMMk',
    '.kkkkkkkHkHkkkkkkk.',
    '........k.k........',
  ],
};
// skabelon og farver pr. fly
const FRONT_OF = {
  dr1: ['tri', 'R', 'R'], spad: ['bi', 's', 's'], dvii: ['bi', 'v', 'q'],
  i16: ['prop', 'q', 'C'], bf109: ['prop', 'g', 'u'], fw190: ['prop', 'G', 'u'], p51: ['prop', 'u', 'u'], p47: ['prop', 'g', 'G'],
  zero: ['prop', 'p', 'p'], yak3: ['prop', 'g', 'u'],
  me262: ['jet', 'v', 'u'], meteor: ['jet', 'g', 'G'], f86: ['jet', 'u', 'U'], mig15: ['jet', 'u', 'U'],
  draken: ['jet', 'v', 'V'], mig21: ['jet', 'u', 'U'], mirage: ['jet', 'g', 'G'], f4: ['twin', 'z', 'G'],
  uh1: ['heli', 'v', 'V'], ah1: ['heli', 'q', 'q'], mi24: ['heli', 'v', 'e'], ah64: ['heli', 'V', 'V'], ka52: ['heli', 'z', 'Z'],
  mig29: ['twin', 'g', 'G'], f15: ['twin', 'g', 'G'], f15e: ['twin', 'G', 'G'], su27: ['twin', 'C', 'g'], f35: ['jet', 'Z', 'z'], f22: ['twin', 'Z', 'z'],
  a6: ['twin', 'g', 'w'], ju87: ['prop', 'q', 'C'], me163: ['jet', 'v', 'u'],
  me110: ['twin', 'g', 'u'], he111: ['twin', 'q', 'C'], b17: ['twin', 'u', 'U'], f111: ['twin', 'g', 'G'], rafale: ['twin', 'g', 'z'], f14: ['twin', 'g', 'G'], a10: ['twin', 'g', 'G'], il2: ['prop', 'v', 'V'], hs129: ['twin', 'g', 'G'], fa18: ['twin', 'g', 'G'], mig23: ['jet', 'u', 'U'], mig25: ['twin', 'g', 'G'], harrier: ['jet', 'g', 'G'], tornado: ['twin', 'g', 'G'], su25: ['twin', 'u', 'U'], typhoon: ['jet', 'g', 'G'], su57: ['twin', 'Z', 'z'], f117: ['twin', 'Z', 'H'],
  a4: ['jet', 'g', 'w'], buccaneer: ['twin', 'z', 'g'], jaguar: ['twin', 'q', 'g'], viggen: ['jet', 'v', 'g'], gripen: ['jet', 'z', 'g'],
};
function frontArt(id) {
  if (FRONT[id]) return FRONT[id];
  const [t, m, l] = FRONT_OF[id] || ['jet', 'g', 'G'];
  return FRONT_T[t].map((row) => row.replace(/M/g, m).replace(/L/g, l).replace(/D/g, 'H'));
}

export const ANGLES = 64;

function parseArt(rows) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const px = new Array(w * h).fill(null);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = PAL[row[x]];
      if (c) px[y * w + x] = c;
    }
  });
  return { w, h, px };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Drej et pixelbillede (art) med vinklen a (omgange, mod uret) og lodret skala sy (-1 = spejlet). */
function rotateArt(art, a, sy) {
  const size = Math.ceil(Math.hypot(art.w, art.h)) + 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const ang = a * Math.PI * 2;
  const cs = Math.cos(ang);
  const sn = Math.sin(ang);
  const cx = art.w / 2;
  const cy = art.h / 2;
  const half = size / 2;
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      const sx = dx + 0.5 - half;
      const syy = -(dy + 0.5 - half); // y op
      // drej tilbage med -a
      const ux = sx * cs + syy * sn;
      let uy = -sx * sn + syy * cs;
      if (sy !== 1) {
        if (Math.abs(sy) < 0.01) continue;
        uy /= sy;
      }
      const ax = Math.floor(cx + ux);
      const ay = Math.floor(cy - uy);
      if (ax < 0 || ay < 0 || ax >= art.w || ay >= art.h) continue;
      const col = art.px[ay * art.w + ax];
      if (!col) continue;
      const [r, g, b] = hexToRgb(col);
      const o = (dy * size + dx) * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

const cache = new Map();
const frontCache = new Map();

function artCanvas(art) {
  const cv = document.createElement('canvas');
  cv.width = art.w;
  cv.height = art.h;
  const c = cv.getContext('2d');
  art.px.forEach((col, i) => {
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(i % art.w, Math.floor(i / art.w), 1, 1);
  });
  return cv;
}

/** Flyet set forfra (til det flade sving). */
export function frontSprite(id) {
  if (!frontCache.has(id)) frontCache.set(id, artCanvas(parseArt(frontArt(id))));
  return frontCache.get(id);
}

// ---------------------------------------------------------------- 3D-modeller
const meshes = new Map();
const views = new Map();
const PHI_STEPS = 24; // rul: 15° pr. billede
const PSI_STEPS = 12; // kurs i pedalsving: 15° pr. billede

/** Har flyet en 3D-model (alle fly undtagen helikopterne)? */
export function hasModel(id) {
  return !!MODELS[id];
}

/**
 * Udfældeligt landingsstel til fly uden fast stel: hovedhjul under vingeroden og et næsehjul
 * (jetfly) eller et halehjul (propelfly). Vises kun, når flyet er lavt og langsomt eller på banen.
 */
function autoGear(spec) {
  const B = spec.body;
  const len = B.len;
  const w = (spec.wings || [])[0];
  const r = Math.max(0.28, len * 0.026);
  const prop = !!spec.prop || ['prop', 'radial', 'blunt'].includes(B.nose);
  const cr = w ? w.pts[0][2] : len * 0.25;
  const wx = w ? w.x : len * 0.4;
  const twin = (spec.eng || []).find((e) => e[5] === 'p' && e[3] > 0.5);
  const yMain = twin ? twin[3] : prop ? Math.min(2.2, len * 0.17) : (B.r || 0.6) * 1.35;
  const gear = [[wx + cr * (prop ? 0.2 : 0.55), yMain, null, r]];
  if (prop) gear.push([len * 0.9, 0, null, r * 0.45]);
  else gear.push([len * 0.17, 0, null, r * 0.8]);
  return gear;
}

/** Har flyet et stel, der kan foldes ud (alle 3D-fly uden fast stel)? */
export function hasRetractGear(id) {
  return !!MODELS[id] && !MODELS[id].gear;
}

/** Pixellængde for fly med 3D-model men uden pixeltegning (de nyeste fly). */
const LEN = { a4: 30, buccaneer: 44, jaguar: 38, viggen: 40, gripen: 35 };
const artLen = (id) => (ART[id] ? ART[id][0].length : LEN[id] || 36);

function meshOf(id, gear) {
  const key = gear ? `${id}+g` : id;
  if (!meshes.has(key)) {
    const spec = gear ? { ...MODELS[id], gear: autoGear(MODELS[id]) } : MODELS[id];
    meshes.set(key, buildMesh(spec, artLen(id)));
  }
  return meshes.get(key);
}

/**
 * Flyet set med rul phi og kurs psi (radianer), i skala S (1 = spilpixel, 2 = dobbelt opløsning).
 * Billederne gemmes, så hver vinkel kun tegnes én gang.
 */
export function planeView(id, phi, psi, S, gear = false) {
  const g = gear && hasRetractGear(id);
  const pi = (((Math.round((phi / (Math.PI * 2)) * PHI_STEPS) % PHI_STEPS) + PHI_STEPS) % PHI_STEPS);
  const si = Math.max(0, Math.min(PSI_STEPS, Math.round((psi / Math.PI) * PSI_STEPS)));
  const key = `${id}|${pi}|${si}|${S}|${g ? 1 : 0}`;
  let img = views.get(key);
  if (!img) {
    img = renderModel(meshOf(id, g), (pi / PHI_STEPS) * Math.PI * 2, (si / PSI_STEPS) * Math.PI, S);
    views.set(key, img);
  }
  return img;
}

function renderSide(id, S) {
  return renderModel(meshOf(id), 0, 0, S);
}

/** Tegn et flys rul-billeder på forhånd (ved kampstart), så første rul ikke hakker. */
export function warmPlane(id) {
  if (!MODELS[id]) return;
  for (let i = 0; i < PHI_STEPS; i++) {
    planeView(id, (i / PHI_STEPS) * Math.PI * 2, 0, 2);
    planeView(id, (i / PHI_STEPS) * Math.PI * 2, 0, 1);
  }
}

/** Beskær et lærred til det tegnede område (til menuerne). */
function cropCanvas(cv) {
  const c = cv.getContext('2d');
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) {
    for (let x = 0; x < cv.width; x++) {
      if (!d[(y * cv.width + x) * 4 + 3]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return cv;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(cv, -x0, -y0);
  return out;
}

/**
 * Hent sprites for et fly. Fly med 3D-model: { model: true, base, w, h }, hvor base er sidebilledet
 * til menuerne. Helikoptere: { upright[64], edge[64], inverted[64], w, h, base }.
 */
export function planeSprites(id) {
  if (cache.has(id)) return cache.get(id);
  if (MODELS[id]) {
    const base = cropCanvas(planeView(id, 0, 0, 1));
    const set = { model: true, base, w: ART[id] || LEN[id] ? artLen(id) : base.width, h: base.height };
    // skarpe udgaver til menuerne (tegnes i skærmens fulde opløsning): 2× og 4×
    let hd2 = null;
    let hd4 = null;
    Object.defineProperty(set, 'hd2', { get: () => hd2 || (hd2 = cropCanvas(renderSide(id, 2))) });
    Object.defineProperty(set, 'hd4', { get: () => hd4 || (hd4 = cropCanvas(renderSide(id, 4))) });
    cache.set(id, set);
    return set;
  }
  const art = parseArt(ART[id] || ART.f16);
  const set = { upright: [], edge: [], inverted: [], w: art.w, h: art.h };
  for (let i = 0; i < ANGLES; i++) {
    const a = i / ANGLES;
    set.upright.push(rotateArt(art, a, 1));
    set.edge.push(rotateArt(art, a, 0.3));
    set.inverted.push(rotateArt(art, a, -1));
  }
  // uroteret billede i præcis størrelse (til menuer)
  const base = document.createElement('canvas');
  base.width = art.w;
  base.height = art.h;
  const bctx = base.getContext('2d');
  art.px.forEach((c, i) => {
    if (!c) return;
    bctx.fillStyle = c;
    bctx.fillRect(i % art.w, Math.floor(i / art.w), 1, 1);
  });
  set.base = base;
  cache.set(id, set);
  return set;
}

/** Helikoptrenes rotor: skift mellem to billeder, så den ser ud til at snurre. */
export function rotorFrame(id) {
  if (!ART[id + '~']) return id;
  return Math.floor(performance.now() / 45) & 1 ? id + '~' : id;
}

/** Vælg sprite efter vinkel, ryg-tilstand og hvor langt et halvrul er (0..1). */
export function pickSprite(set, a, inv, rollPhase) {
  const i = Math.round(a * ANGLES) % ANGLES;
  if (rollPhase > 0.2 && rollPhase < 0.8) return set.edge[i];
  return inv ? set.inverted[i] : set.upright[i];
}
