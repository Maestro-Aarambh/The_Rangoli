import 'dotenv/config';
import app from './src/app.js';
import connectDB from './src/config/database.js';
import { initializeRoleSystem } from './src/util/roleSetup.util.js';
import { warmUpMailTransport } from './src/util/mail.util.js';
import { ensureCatalogCategoriesSeeded } from './src/services/catalogCategory.service.js';
import { ensurePricingRuleIndexes } from './src/models/pricingRule.model.js';

connectDB()
  .then(() => initializeRoleSystem())
  .then(() => ensureCatalogCategoriesSeeded())
  .then(() => ensurePricingRuleIndexes())
  .then(() => {
    warmUpMailTransport();
    const host = process.env.HOST || '127.0.0.1';
    const port = process.env.PORT || 3001;

    app.listen(port, host, () => {
      console.log(`Server is running at http://${host}:${port}`);
    });
  })
  .catch((err) => {
    console.log(err);
  });