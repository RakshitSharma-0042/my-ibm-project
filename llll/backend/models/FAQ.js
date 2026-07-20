import mongoose from 'mongoose';

const FAQSchema = new mongoose.Schema({
    question: { type: String, required: true },
    answer: { type: String, required: true },
    category: { type: String, required: true, index: true }
}, { timestamps: true });

export default mongoose.model('FAQ', FAQSchema);