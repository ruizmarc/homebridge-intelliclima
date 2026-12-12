import { ThermostatAccesory, ThermostatStatusEnum } from '../../accessories/ThermostatAccessory.js';
import { C800_MODELS } from '../../settings.js';
import { IntelliClimaTransport, ThermostatModel } from './thermostat-model.js';

export class C800Thermostat implements ThermostatModel {

  static supports(model: string): boolean {
    return C800_MODELS.includes(model);
  }

  constructor(private readonly transport: IntelliClimaTransport) {}

  getDevice(deviceId: string) {
    return this.transport.getDevice(deviceId);
  }

  async setTargetTemperature(thermostat: ThermostatAccesory, temperature: number): Promise<void> {
    const mode = this.toIntelliClimaMode(thermostat.handleTargetHeatingCoolingStateGet());
    await this.write(thermostat, { serial: thermostat.serialNumber, w_Tset_Tman: temperature, mode },
      `Changing temperature to ${temperature} for device: ${thermostat.name}`,
      `Error while changing temperature to ${temperature} for device: ${thermostat.name}`);
  }

  async changeMode(thermostat: ThermostatAccesory, mode: ThermostatStatusEnum): Promise<void> {
    await this.write(thermostat, {
      serial: thermostat.serialNumber,
      mode: this.toIntelliClimaMode(mode),
      w_Tset_Tman: thermostat.handleTargetTemperatureGet(),
    }, `Changing mode to ${mode} for device: ${thermostat.name}`,
    `Error while changing mode to ${mode} for device: ${thermostat.name}`);
  }

  private async write(thermostat: ThermostatAccesory, body: object, info: string, errorMessage: string) {
    this.transport.log.info(info);
    this.transport.log.debug(JSON.stringify(body));
    try {
      this.transport.log.debug(JSON.stringify(await this.transport.post('C800/scrivi/', body)));
    } catch (error) {
      this.transport.log.error(errorMessage);
      this.transport.log.debug(JSON.stringify(error));
    }
  }

  private toIntelliClimaMode(status: ThermostatStatusEnum): number {
    if (status === ThermostatStatusEnum.HEAT) {
      return 1;
    }
    if (status === ThermostatStatusEnum.AUTO) {
      return 2;
    }
    return 0;
  }
}
