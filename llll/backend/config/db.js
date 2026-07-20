import mongoose from 'mongoose';

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_chatbot');
        console.log(`Data Pipeline Secured: MongoDB Connected to ${conn.connection.host}`);
    } catch (error) {
        console.error(`Database Layer Error: ${error.message}`);
        process.exit(1);
    }
};

export default connectDB;