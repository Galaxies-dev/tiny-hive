/**
 * Web build: the same art as images.ts, as smaller WebP copies (tools/make-web-art.mjs →
 * assets/art/web). The PNGs are sized for the native apps; in a browser they made the first load
 * about 1.9 MB. Keep both files in step: images.test.mjs fails if a picture is missing here.
 */
import type { ImageSource } from 'expo-image';

type Art = ImageSource | number | null;

export const art = {
  hive: [
    require('../../../assets/art/web/hive_1.webp'),
    require('../../../assets/art/web/hive_2.webp'),
    require('../../../assets/art/web/hive_3.webp'),
    require('../../../assets/art/web/hive_4.webp'),
  ] as Art[], // stages 1..4
  beeWorker: require('../../../assets/art/web/bee_worker.webp') as Art,
  beeForager: require('../../../assets/art/web/bee_forager.webp') as Art,
  beeBumble: require('../../../assets/art/web/bee_bumble.webp') as Art,
  flowerPatch: require('../../../assets/art/web/flower_patch.webp') as Art,
  beekeeper: require('../../../assets/art/web/beekeeper.webp') as Art,
  honeyTruck: require('../../../assets/art/web/honey_truck.webp') as Art,
  /** Upgrade decorations, one per generator (worker, forager, flower, bumblebee, beekeeper, truck). */
  deco: [
    require('../../../assets/art/web/deco_water.webp'),
    require('../../../assets/art/web/deco_clover.webp'),
    require('../../../assets/art/web/deco_sunflower.webp'),
    require('../../../assets/art/web/deco_lavender.webp'),
    require('../../../assets/art/web/deco_shed.webp'),
    require('../../../assets/art/web/deco_stall.webp'),
  ] as Art[],
  queenPoint: require('../../../assets/art/web/queen_point.webp') as Art,
  queenCheer: require('../../../assets/art/web/queen_cheer.webp') as Art,
  jelly: require('../../../assets/art/web/jelly.webp') as Art,
};
