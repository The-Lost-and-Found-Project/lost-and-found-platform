export type MeetingDevices = {mic:string;camera:string;speaker:string};
export const MEETING_DEVICE_KEY: string;
export function normalizeDevices(value:unknown): MeetingDevices;
export function readDeviceDefaults(storage?:Storage): MeetingDevices;
export function saveDeviceDefaults(value:unknown,storage?:Storage): boolean;
export function availableDevices(value:unknown,inventory:Array<{kind:string;deviceId:string}>): MeetingDevices;
export function joinDeviceOptions(value:unknown): {audioSource?:string;videoSource?:string};
