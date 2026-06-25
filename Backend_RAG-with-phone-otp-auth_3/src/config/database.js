import mongoose from 'mongoose';
import dotenv from 'dotenv'
dotenv.config()


async function connectDB() {
    try {
        const dbName = process.env.MONGO_DB || 'RangoliRAG';
        await mongoose.connect(process.env.MONGO_URI, {
            dbName,
            serverSelectionTimeoutMS: 8000,
            maxPoolSize: 10,
        });
        console.log(`MongoDB connected (${dbName}.products)`);
    } catch (error) {
        console.error('MongoDB connection failed:', error.message);
        process.exit(1);
    }
    
}
export default connectDB;
