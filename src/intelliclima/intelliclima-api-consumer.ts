import {
  createHash,
  randomUUID,
} from 'node:crypto';
import { Logger, PlatformConfig } from 'homebridge';
import axios from 'axios';
import {
  FCIC_CONFIG_API_FOLDER_MONO,
  FCIC_CONFIG_SERVER_HTTP,
  SUPPORTED_MODELS,
} from '../settings.js';
import { C800Thermostat } from './thermostats/c800-thermostat.js';
import { CH180Thermostat } from './thermostats/ch180-thermostat.js';
import { ThermostatModel } from './thermostats/thermostat-model.js';
import {
  IntelliClimaGetDeviceBody,
  IntelliClimaGetDeviceResponse,
  IntelliClimaGetHousesResponse,
  IntelliClimaLoginBody,
  IntelliClimaLoginResponse,
} from './intelliclima-types.js';
import { ThermostatAccesory, ThermostatStatusEnum } from '../accessories/ThermostatAccessory.js';

export class IntelliClimaAPIConsumer {

  private authToken?: string;
  private userId?: string;
  private houseId?: string;
  private deviceIds?: string[];
  private readonly models = new Map<string, ThermostatModel>();

  constructor(
    public readonly log: Logger,
    private readonly config: PlatformConfig,
  ) {
  }

  async login(): Promise<void> {
    const username = this.config.username;
    const password = this.config.password;
    const hashedPassword = createHash('sha256').update(password).digest('hex');
    const apiUrl = this.generateReadUrl(`user/login/${username}/${hashedPassword}`);
    const loginBody: IntelliClimaLoginBody = {
      manufacturer: 'Homebridge',
      model: 'NodeJS',
      platform: 'IntelliClimaHomebridge',
      version: '1.0.0',
      serial: 'unknown',
      uuid: randomUUID().toUpperCase(),
      language: 'english',
    };
    try {
      this.log.info(`Login with Intelliclima user: ${username}`);
      this.log.debug(JSON.stringify(loginBody, null, 2));
      const loginResponse = (await axios.post(apiUrl, loginBody)).data as IntelliClimaLoginResponse;
      if (loginResponse.status !== 'OK') {
        this.log.error(`Invalid credentials while logging in with user: ${username}`);
        this.log.debug(JSON.stringify(loginResponse));
        return;
      }
      this.log.debug(JSON.stringify(loginResponse, null, 2));
      this.authToken = loginResponse.token;
      this.userId = loginResponse.id;
    } catch (error) {
      this.log.error(`Error while logging in with user: ${username}`);
      this.log.debug(JSON.stringify(error));
      return;
    }
    await this.setHouseAndDeviceIds();
  }

  async getDevices(): Promise<IntelliClimaGetDeviceResponse[]> {
    const devices: IntelliClimaGetDeviceResponse[] = [];
    for (const deviceId of this.deviceIds ?? []) {
      if (Number(deviceId) <= 0) {
        continue;
      }
      try {
        const getDeviceResponse = await this.getDevice(deviceId);
        devices.push(getDeviceResponse);
      } catch (error) {
        this.log.error(`Error while getting device: ${deviceId}`);
        this.log.debug(JSON.stringify(error));
      }
    }
    return devices;
  }

  async getDevice(deviceId: string): Promise<IntelliClimaGetDeviceResponse> {
    const apiUrl = this.generateReadUrl('sync/cronos380');
    const getDeviceBody: IntelliClimaGetDeviceBody = {
      IDs: deviceId,
      ECOs: '',
      includi_eco: true,
      includi_ledot: true,
    };
    this.log.debug('Obtaining Intelliclima device: ', deviceId);
    this.log.debug(JSON.stringify(getDeviceBody));
    const getDeviceResponse = (await axios.post(apiUrl, getDeviceBody)).data as IntelliClimaGetDeviceResponse;
    getDeviceResponse.data = getDeviceResponse.data.map(deviceData => {
      return {
        ...deviceData,
        model: JSON.parse(deviceData.model.toString()),
        // CH models (e.g. CH180WiFi) return config: null.
        config: deviceData.config ? JSON.parse(deviceData.config.toString()) : deviceData.config,
      };
    });
    for (const device of getDeviceResponse.data) {
      this.registerModel(device.model.modello);
    }
    this.log.debug(JSON.stringify(getDeviceResponse));
    return getDeviceResponse;
  }

  async post(path: string, body?: unknown, authenticated = false): Promise<unknown> {
    const headers = authenticated ? { Token: this.authToken, Tokenid: this.userId, Reqid: 'xxx' } : undefined;
    return (await axios.post(this.generateReadUrl(path), body, { headers })).data;
  }

  async setDeviceTargetTemperature(thermostat: ThermostatAccesory, temperature: number): Promise<void> {
    const model = this.models.get(thermostat.model);
    if (!model) {
      return this.logUnsupportedWrite(thermostat);
    }
    await model.setTargetTemperature(thermostat, temperature);
  }

  async changeMode(thermostat: ThermostatAccesory, mode: ThermostatStatusEnum): Promise<void> {
    const model = this.models.get(thermostat.model);
    if (!model) {
      return this.logUnsupportedWrite(thermostat);
    }
    await model.changeMode(thermostat, mode);
  }

  private logUnsupportedWrite(thermostat: ThermostatAccesory): void {
    this.log.error(`Trying to update info for ${thermostat.model}. ` +
      `Only ${SUPPORTED_MODELS.join(', ')} models are supported to update values at this moment. ` +
      'Open an issue and share the log with your model or feel free to open a PR to add support for other models');
  }

  private registerModel(modelName: string): void {
    if (this.models.has(modelName)) {
      return;
    }
    if (C800Thermostat.supports(modelName)) {
      this.models.set(modelName, new C800Thermostat(this));
    } else if (CH180Thermostat.supports(modelName)) {
      this.models.set(modelName, new CH180Thermostat(this));
    }
  }

  private async setHouseAndDeviceIds(): Promise<void> {
    try {
      const apiUrl = this.generateReadUrl(`casa/elenco2/${this.userId}`);
      const headers = {
        'Tokenid': this.userId,
        'Token': this.authToken,
      };
      this.log.info(`Obtaining Intelliclima house for user: ${this.userId}`);
      this.log.debug(JSON.stringify(headers));
      const getHousesResponse = (await axios.post(apiUrl, null, { headers })).data as IntelliClimaGetHousesResponse;
      this.log.debug(JSON.stringify(getHousesResponse));
      this.houseId = Object.keys(getHousesResponse.houses)[0];
      this.deviceIds = getHousesResponse.houses[this.houseId].map((device) => device.id);
    } catch (error) {
      this.log.error(`Error while getting houses for user: ${this.userId}`);
      this.log.debug(JSON.stringify(error));
      return;
    }
  }

  private generateReadUrl(path: string) {
    return `${FCIC_CONFIG_SERVER_HTTP}${FCIC_CONFIG_API_FOLDER_MONO}${path}`;
  }

}

