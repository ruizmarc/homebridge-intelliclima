import { Logger } from 'homebridge';
import { ThermostatAccesory, ThermostatStatusEnum } from '../../accessories/ThermostatAccessory.js';
import { IntelliClimaGetDeviceResponse } from '../intelliclima-types.js';

/** Operations that vary between IntelliClima thermostat models. */
export interface ThermostatModel {
  getDevice(deviceId: string): Promise<IntelliClimaGetDeviceResponse>;
  setTargetTemperature(thermostat: ThermostatAccesory, temperature: number): Promise<void>;
  changeMode(thermostat: ThermostatAccesory, mode: ThermostatStatusEnum): Promise<void>;
}

export interface IntelliClimaTransport {
  readonly log: Logger;
  getDevice(deviceId: string): Promise<IntelliClimaGetDeviceResponse>;
  post(path: string, body?: unknown, authenticated?: boolean): Promise<unknown>;
}
