import { EventEmitter } from 'node:events';

class ParcelEvents extends EventEmitter {}

const parcelEvents = new ParcelEvents();

export default parcelEvents;
