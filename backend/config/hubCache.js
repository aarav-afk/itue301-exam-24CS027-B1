import NodeCache from 'node-cache';

const hubCache = new NodeCache({ stdTTL: 60, checkperiod: 10 });

export default hubCache;
