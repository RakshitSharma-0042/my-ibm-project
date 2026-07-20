import { GoogleGenAI } from '@google/genai';
import Chat from '../models/Chat.js';
import FAQ from '../models/FAQ.js';

// Initialization sequence for the official Google Gen AI SDK
const aiEngine = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export const communicateWithAI = async (req, res, next) => {
    try {
        const { userMessage, chatId } = req.body;
        const studentMeta = req.user;

        // Intent Categorization & Context System Prompts
        const diagnosticPrompt = `
You are an advanced automated operational assistant linked to CampusHub Campus Admin Engine.
Analyze the student query below and identify its category. Return exactly one of these labels:
[Admissions, Academics, Examinations, Fees, Scholarships, Library, Placement Cell, Hostel, Transport, Events, Student Support, Notifications, General].

Student Query: "${userMessage}"
Category Label:`;

        let assignedCategory = 'General';
        try {
            const classificationResult = await aiEngine.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: diagnosticPrompt,
            });
            const textResponse = classificationResult.text?.trim() || 'General';
            if (textResponse) assignedCategory = textResponse;
        } catch (err) {
            console.error('Classification Pipeline Fault:', err);
        }

        // Query Local Knowledge Base dynamically
        const contextualFaqs = await FAQ.find({ category: assignedCategory }).limit(3);
        let groundingDataBlock = "";
        if (contextualFaqs.length > 0) {
            groundingDataBlock = "\nUse the following verified internal FAQ information to strictly ground your response:\n" +
                contextualFaqs.map(f => `Q: ${f.question}\nA: ${f.answer}`).join("\n");
        }

        // Fetch Historical Context from Database
        let currentSession;
        let dialogueTimeline = [];
        if (chatId) {
            currentSession = await Chat.findOne({ _id: chatId, userId: studentMeta.id });
        }
        
        if (!currentSession) {
            currentSession = new Chat({ userId: studentMeta.id, messages: [], categoryTag: assignedCategory });
        } else {
            // Keep up to 6 previous dialogue tracks to safely regulate model tokens
            dialogueTimeline = currentSession.messages.slice(-6).map(m => ({
                role: m.sender === 'student' ? 'user' : 'model',
                parts: [{ text: m.text }]
            }));
        }

        // Inject Dynamic Context Guardrails
        const centralSystemDirective = `You are CampusHub AI Assistant. Student Context: Name=${studentMeta.name}, Dept=${studentMeta.dept}. 
Always respond professionally using Markdown formatting. Highlight key dates, locations, and actions in bold text.${groundingDataBlock}`;

        // Construct complete Multi-Turn execution structure
        const targetModel = 'gemini-2.5-flash';
        const interactionPayload = {
            model: targetModel,
            contents: [
                ...dialogueTimeline,
                { role: 'user', parts: [{ text: userMessage }] }
            ],
            config: {
                systemInstruction: centralSystemDirective,
                temperature: 0.3
            }
        };

        const generationOutput = await aiEngine.models.generateContent(interactionPayload);
        const engineResponseText = generationOutput.text || "I apologize, our core generation engine encountered an inline latency block. Please repeat the transmission.";

        // Persist interaction to database
        currentSession.messages.push({ sender: 'student', text: userMessage });
        currentSession.messages.push({ sender: 'ai', text: engineResponseText });
        currentSession.categoryTag = assignedCategory;
        await currentSession.save();

        res.status(200).json({
            success: true,
            chatId: currentSession._id,
            response: engineResponseText,
            category: assignedCategory
        });
    } catch (error) {
        next(error);
    }
};

export const fetchSessionRecords = async (req, res, next) => {
    try {
        const documents = await Chat.find({ userId: req.user.id })
            .sort({ updatedAt: -1 })
            .select('_id categoryTag messages updatedAt');
        
        const sessions = documents.map(doc => ({
            chatId: doc._id,
            tag: doc.categoryTag,
            preview: doc.messages[doc.messages.length - 1]?.text || 'Empty conversation thread',
            date: doc.updatedAt
        }));
        res.status(200).json({ success: true, sessions });
    } catch (error) {
        next(error);
    }
};

export const createKnowledgeRecord = async (req, res, next) => {
    try {
        const { question, answer, category } = req.body;
        const newRecord = await FAQ.create({ question, answer, category });
        res.status(201).json({ success: true, data: newRecord });
    } catch (error) {
        next(error);
    }
};

export const compileSystemAnalytics = async (req, res, next) => {
    try {
        const totalUsers = await Chat.distinct('userId');
        const totalTransfers = await Chat.countDocuments();
        
        const clusterDistribution = await Chat.aggregate([
            { $group: { _id: '$categoryTag', metricsCount: { $sum: 1 } } },
            { $sort: { metricsCount: -1 } }
        ]);

        res.status(200).json({
            success: true,
            metrics: {
                connectedProfiles: totalUsers.length,
                totalDialoguesProcessed: totalTransfers,
                distribution: clusterDistribution
            }
        });
    } catch (error) {
        next(error);
    }
};