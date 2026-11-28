import { ResponderSet } from './keyword_responder';
import Alien from './alien';
import CoinFlip from './coinflip';
import Help from './help';
import Joke from './joke';
import MarioFact from './mariofact';
import Name from './name';
import Ninjafact from './ninjafact';
import Play from './play';
import PokemonFact from './pokemonfact';
import Random from './random';
import Remember from './remember';
import Repeat from './repeat';
import Roll from './roll';
import Say from './say';
import Score from './score';
import StarwarsFact from './starwarsfact';
import SuperheroFact from './superherofact';
import What from './what';
import WorldFact from './worldfact';

export function getResponders(): ResponderSet {
  return {
    alien: Alien,
    coinflip: CoinFlip,
    help: Help,
    joke: Joke,
    mariofact: MarioFact,
    name: Name,
    ninjafact: Ninjafact,
    play: Play,
    pokemonfact: PokemonFact,
    random: Random,
    remember: Remember,
    repeat: Repeat,
    roll: Roll,
    say: Say,
    score: Score,
    starwarsfact: StarwarsFact,
    superherofact: SuperheroFact,
    what: What,
    worldfact: WorldFact,
  };
}

export { keywordTester } from './keyword_tester';

