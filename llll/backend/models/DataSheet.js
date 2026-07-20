import mongoose from 'mongoose';

const DataSheetSchema = new mongoose.Schema({
    module_name: { type: String, required: true, unique: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

export default mongoose.model('DataSheet', DataSheetSchema);