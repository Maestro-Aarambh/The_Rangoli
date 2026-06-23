import 'dotenv/config';
import app from './src/app.js';
import connectDB from './src/config/database.js';

connectDB()
  .then(() => {
    const Port = process.env.PORT || 3001;

    app.listen(Port, () => {
      console.log(`Server is running at http://localhost:${Port}`);
    });
  })
  .catch((err) => {
    console.log(err);
  });
