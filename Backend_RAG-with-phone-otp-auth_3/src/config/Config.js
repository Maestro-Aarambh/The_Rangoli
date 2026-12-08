import dotenv from 'dotenv'
dotenv.config()

if (!process.env.MONGO_URI) {
  throw new Error('MONGO_URI is not defined in .env file');
}

const config = {
  MONGO_URI: process.env.MONGO_URI,
  MONGO_DB: process.env.MONGO_DB || 'RangoliRAG',
}

export default config
