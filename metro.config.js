const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// 3D figure models (.glb) are bundled as plain assets.
config.resolver.assetExts.push('glb');

module.exports = config;
