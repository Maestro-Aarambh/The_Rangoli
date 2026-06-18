import Faucet       from '../models/faucet.model.js';
import Shower       from '../models/shower.model.js';
import Basin        from '../models/basin.model.js';
import Sanitaryware from '../models/sanitaryware.model.js';

export const MODEL_REGISTRY = [
  { category: 'faucets',      model: Faucet       },
  { category: 'showers',      model: Shower       },
  { category: 'basins',       model: Basin        },
  { category: 'sanitaryware', model: Sanitaryware },
];