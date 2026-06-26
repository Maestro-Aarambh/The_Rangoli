import 'dotenv/config';
import app from './src/app.js';
import connectDB from './src/config/database.js';
import { initializeRoleSystem } from './src/util/roleSetup.util.js';
import { warmUpMailTransport } from './src/util/mail.util.js';

connectDB()
  .then(() => initializeRoleSystem())
  .then(() => {
    warmUpMailTransport();
    const Port = process.env.PORT || 3001;

    app.listen(Port, () => {
      console.log(`Server is running at http://localhost:${Port}`);
    });
  })
  .catch((err) => {
    console.log(err);
  });
