/**
 * Portrait on iPad too (SPEC: "portrait on both"). Expo's `orientation: "portrait"` only sets the
 * iPhone key; prebuild leaves all four orientations in `UISupportedInterfaceOrientations~ipad`.
 * The layout still adapts to any window size (iPad windowing can resize the app regardless).
 */
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function withIpadPortrait(config) {
  return withInfoPlist(config, (config) => {
    config.modResults['UISupportedInterfaceOrientations~ipad'] = [
      'UIInterfaceOrientationPortrait',
      'UIInterfaceOrientationPortraitUpsideDown',
    ];
    return config;
  });
};
