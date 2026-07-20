import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    password: { type: String, required: true },
    studentId: { type: String, required: true, unique: true },
    department: { type: String, required: true },
    semester: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student' }
}, { timestamps: true });

export default mongoose.model('User', UserSchema);