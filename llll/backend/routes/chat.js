import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import DataSheet from '../models/DataSheet.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- NEW: Chatbot Database for conversational patterns ---
const chatbotIntents = {
    "intents": [
        {
            "tag": "greeting", 
            "patterns": ["hi", "hello", "hey", "good morning", "wassup"], 
            "responses": ["Hello! How can I help you today?", "Hi there! How can I assist you with your college queries?"]
        },
        {
            "tag": "farewell", 
            "patterns": ["bye", "goodbye", "see you", "exit", "quit"], 
            "responses": ["Goodbye! Have a great day.", "See you later! Take care."]
        },
        {
            "tag": "thanks",
            "patterns": ["thank you", "thanks", "thank you so much"],
            "responses": ["You're very welcome!", "Happy to help!"]
        }
    ]
};

async function seedDataIfNeeded() {
    const count = await DataSheet.countDocuments();
    if (count === 0) {
        try {
            const jsonPath = path.join(process.cwd(), 'datasheet.json');
            const rawData = fs.readFileSync(jsonPath, 'utf8');
            const parsedJson = JSON.parse(rawData);

            const modulesToInsert = Object.keys(parsedJson.modules).map(key => ({
                module_name: key,
                data: parsedJson.modules[key]
            }));

            await DataSheet.insertMany(modulesToInsert);
            console.log("Database seeded successfully!");
        } catch (err) {
            console.error("Failed to seed JSON:", err);
        }
    }
}

// Updated endpoint path to avoid 405 routing collision errors
router.post('/chatsystem/message', async (req, res) => {
    const userMessage = req.body.userMessage || req.body.message || req.body.text || req.body.msg;
    
    if (!userMessage) {
        return res.status(400).json({ 
            success: false, 
            error: `Message is required. Received fields: ${JSON.stringify(req.body)}` 
        });
    }

    const cleanMessage = userMessage.toLowerCase().trim();

    try {
        await seedDataIfNeeded();

        // STEP 1: Check Conversational Intents (Greetings, Farewell, Thanks)
        for (let intent of chatbotIntents.intents) {
            for (let pattern of intent.patterns) {
                if (cleanMessage === pattern || cleanMessage.startsWith(pattern + ' ') || cleanMessage.endsWith(' ' + pattern)) {
                    const randomIndex = Math.floor(Math.random() * intent.responses.length);
                    return res.json({ success: true, reply: intent.responses[randomIndex] });
                }
            }
        }

        // STEP 2: Check FAQs Module (For attendance queries)
        const faqModule = await DataSheet.findOne({ module_name: 'knowledge_base_and_directory' });
        if (faqModule && faqModule.data.faqs) {
            const matchedFaq = faqModule.data.faqs.find(f => 
                cleanMessage.includes(f.question.toLowerCase()) || 
                cleanMessage.includes(f.intent.toLowerCase()) ||
                (cleanMessage.includes('attendance') && f.question.toLowerCase().includes('attendance'))
            );
            if (matchedFaq) {
                return res.json({ success: true, reply: matchedFaq.answer });
            }
        }

        // STEP 3: Check Library Details
        if (cleanMessage.includes('library')) {
            const opsModule = await DataSheet.findOne({ module_name: 'student_operations_and_logistics' });
            const library = opsModule?.data?.infrastructure_logistics?.library;
            if (library) {
                return res.json({ 
                    success: true, 
                    reply: `The library is open ${library.timings}. Rules: ${library.rules.join(' ')}` 
                });
            }
        }

        // STEP 4: Check Placement Details
        if (cleanMessage.includes('placement') || cleanMessage.includes('google') || cleanMessage.includes('microsoft')) {
            const careerModule = await DataSheet.findOne({ module_name: 'career_guidance_and_engagement' });
            const placements = careerModule?.data?.placements_and_internships?.seed_data || [];
            
            const matchedCompany = placements.find(p => cleanMessage.includes(p.company_name.toLowerCase()));
            if (matchedCompany) {
                return res.json({
                    success: true,
                    reply: `${matchedCompany.company_name} is offering a ${matchedCompany.type} role with a compensation of ${matchedCompany.compensation}. Process: ${matchedCompany.application_process}`
                });
            }
        }

        // Default response if no keyword or conversational intent matches
        res.json({ 
            success: true, 
            reply: "I couldn't find a direct answer for that in the datasheet. Please try asking about library timings, attendance thresholds, or placements." 
        });

    } catch (error) {
        console.error("Chat error:", error);
        res.status(500).json({ success: false, error: 'Internal processing error.' });
    }
});

export default router;