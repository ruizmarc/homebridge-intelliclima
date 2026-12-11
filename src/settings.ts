/**
 * This is the name of the platform that users will use to register the plugin in the Homebridge config.json
 */
export const PLATFORM_NAME = 'IntelliClima Homebridge';

/**
 * This must match the name of your plugin as defined the package.json
 */
export const PLUGIN_NAME = 'homebridge-intelliclima';

export const FCIC_CONFIG_API_FOLDER_MONO = '/server_v1_mono/api/';
export const FCIC_CONFIG_API_FOLDER_MULTI = '/server_v1_multi/api/';
export const FCIC_CONFIG_API_FOLDER_C800 = '/server_v1_mono/api/';

export const FCIC_CONFIG_SERVER_HTTP = 'https://intelliclima.fantinicosmi.it';

export const C800_MODELS = ['C800WiFi'];
export const CH180_MODELS = ['CH180WiFi'];
export const SUPPORTED_MODELS = [...C800_MODELS, ...CH180_MODELS];
