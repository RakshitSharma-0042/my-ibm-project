import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import chatRouter from './routes/chat.js';

dotenv.config();
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Enhanced CORS policy to allow cross-origin requests from Live Server (port 5500)
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// --- AUTOMATIC FRONTEND PATH DETECTION ---
let frontendPath = path.join(__dirname, '../frontend');

if (!fs.existsSync(path.join(frontendPath, 'dashboard.html'))) {
    const alternativePath = path.join(__dirname, '../../frontend');
    if (fs.existsSync(path.join(alternativePath, 'dashboard.html'))) {
        frontendPath = alternativePath;
    }
}

console.log(`[Static Files] Serving frontend assets from: ${path.resolve(frontendPath)}`);

// Serve the static assets
app.use(express.static(frontendPath));

// Mount your API router
app.use('/api', chatRouter); 

// Catch-all route to explicitly serve dashboard.html
app.get('/dashboard.html', (req, res) => {
    const fullHtmlPath = path.join(frontendPath, 'dashboard.html');
    if (fs.existsSync(fullHtmlPath)) {
        res.sendFile(fullHtmlPath);
    } else {
        res.status(404).send(`Cannot find dashboard.html. Server looked in: ${path.resolve(frontendPath)}`);
    }
});

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/campushub')
  .then(() => console.log('Data Pipeline Secured: MongoDB Connected to 127.0.0.1'))
  .catch(err => console.error('MongoDB connection error:', err));

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
    console.log(`Backend clusters operating securely on port ${PORT}`);
});