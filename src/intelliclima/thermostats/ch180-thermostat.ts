import { setTimeout as delay } from 'node:timers/promises';
import { IntelliClimaTransport, ThermostatModel } from './thermostat-model.js';
import { CH180_MODELS } from '../../settings.js';
import { ThermostatAccesory, ThermostatStatusEnum } from '../../accessories/ThermostatAccessory.js';

const COMMAND_DELAY_MS = 2000;

/** CH `c_mode` values reported by the IntelliClima API. */
export enum CHMode {
  MANUAL = 0,
  AUTO = 1,
  HOLIDAY = 2,
  JOLLY = 3,
  OFF = 4,
}

/** Season (`ws`): 0 winter (heating), 1 summer (cooling). */
export type CHSeason = 0 | 1;

const CH_PRE_MODE_CHANGE_FRAME = '2600000000';
const toHex2 = (value: number): string => value.toString(16).toUpperCase().padStart(2, '0');

function encodeTemperature(celsius: number): string {
  const [integerPart, tenths] = celsius.toFixed(1).split('.').map(Number);
  return toHex2(integerPart) + toHex2(tenths);
}

function modeFrame(mode: CHMode, season: CHSeason, zone: number): string {
  return `1B0${mode}0${season}00${zone}0`;
}

function manualTemperatureFrame(celsius: number, season: CHSeason, zone: number): string {
  return `0C${encodeTemperature(celsius)}0${season}${zone}0`;
}

export class CH180Thermostat implements ThermostatModel {
  static supports(model: string): boolean {
    return CH180_MODELS.includes(model);
  }

  constructor(private readonly transport: IntelliClimaTransport) {}

  getDevice(deviceId: string) {
    return this.transport.getDevice(deviceId);
  }

  async setTargetTemperature(thermostat: ThermostatAccesory, temperature: number): Promise<void> {
    const { season, zone } = thermostat;
    this.transport.log.info(`Changing temperature to ${temperature} for device: ${thermostat.name}`);
    try {
      await this.send(thermostat.serialNumber, manualTemperatureFrame(temperature, season, zone));
      await delay(COMMAND_DELAY_MS);
      await this.send(thermostat.serialNumber, modeFrame(CHMode.MANUAL, season, zone));
    } catch (error) {
      this.logError(`Error while changing temperature to ${temperature} for device: ${thermostat.name}`, error);
    }
  }

  async changeMode(thermostat: ThermostatAccesory, mode: ThermostatStatusEnum): Promise<void> {
    if (mode === ThermostatStatusEnum.HEAT) {
      await this.setTargetTemperature(thermostat, thermostat.targetTemperatureCelsius);
      return;
    }
    const chMode = mode === ThermostatStatusEnum.OFF ? CHMode.OFF : mode === ThermostatStatusEnum.AUTO ? CHMode.AUTO : undefined;
    if (chMode === undefined) {
      this.transport.log.warn(`Mode ${mode} is not supported for ${thermostat.model} (${thermostat.name}). Cooling requires changing the season from the IntelliClima app.`);
      return;
    }
    const { season, zone } = thermostat;
    this.transport.log.info(`Changing mode to ${mode} for device: ${thermostat.name}`);
    try {
      await this.send(thermostat.serialNumber, CH_PRE_MODE_CHANGE_FRAME);
      await this.send(thermostat.serialNumber, modeFrame(chMode, season, zone));
    } catch (error) {
      this.logError(`Error while changing mode to ${mode} for device: ${thermostat.name}`, error);
    }
  }

  private async send(serial: string, frame: string): Promise<void> {
    const response = await this.transport.post(`crono/send/${encodeURIComponent(serial)}/${frame}`, '', true);
    this.transport.log.debug(JSON.stringify(response));
  }

  private logError(message: string, error: unknown) {
    this.transport.log.error(message);
    this.transport.log.debug(JSON.stringify(error));
  }
}
