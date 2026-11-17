/**
 * Generated art (tools/gen-art.mjs → assets/art, prompts in tools/art-manifest.json). If a picture
 * is ever removed, set it to null here: the UI falls back to the drawn placeholders.
 */
import type { ImageSource } from 'expo-image';

type Art = ImageSource | number | null;

export const art = {
  hive: [
    require('../../../assets/art/hive_1.png'),
    require('../../../assets/art/hive_2.png'),
    require('../../../assets/art/hive_3.png'),
    require('../../../assets/art/hive_4.png'),
  ] as Art[], // stages 1..4
  beeWorker: require('../../../assets/art/bee_worker.png') as Art,
  beeForager: require('../../../assets/art/bee_forager.png') as Art,
  beeBumble: require('../../../assets/art/bee_bumble.png') as Art,
  flowerPatch: require('../../../assets/art/flower_patch.png') as Art,
  beekeeper: require('../../../assets/art/beekeeper.png') as Art,
  honeyTruck: require('../../../assets/art/honey_truck.png') as Art,
  /** Upgrade decorations, one per generator (worker, forager, flower, bumblebee, beekeeper, truck). */
  deco: [
    require('../../../assets/art/deco_water.png'),
    require('../../../assets/art/deco_clover.png'),
    require('../../../assets/art/deco_sunflower.png'),
    require('../../../assets/art/deco_lavender.png'),
    require('../../../assets/art/deco_shed.png'),
    require('../../../assets/art/deco_stall.png'),
  ] as Art[],
  queenPoint: require('../../../assets/art/queen_point.png') as Art,
  queenCheer: require('../../../assets/art/queen_cheer.png') as Art,
  jelly: require('../../../assets/art/jelly.png') as Art,
};
